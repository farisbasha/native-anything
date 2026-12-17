<?php

namespace App\Models;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * MY_Model on Laravel's query builder: a model's default select, joins and order (default_*()), the conditions its caller
 * sets directly (applied before the defaults, as CodeIgniter's shared query builder does) and the filter_*() conditions
 * (applied after them), the rows as stdClass objects with every value a string (config/database.php), pagination with
 * SQL_CALC_FOUND_ROWS / FOUND_ROWS() and the form values of the edit pages.
 */
abstract class CiModel
{
    protected string $table;

    protected string $primaryKey;

    protected int $defaultLimit = 15;

    /** @var list<callable(Builder): void> */
    private array $direct = [];

    /** @var list<callable(Builder): void> */
    private array $filters = [];

    /** @var list<object> */
    protected array $rows = [];

    public array $form_values = [];

    public $offset = 0;

    public $total_rows = 0;

    public $total_pages = 0;

    public $previous_offset = 0;

    public $next_offset = 0;

    public $last_offset = 0;

    public static function make(): static
    {
        return new static;
    }

    /** default_select(), default_join(), default_order_by() of the original model */
    protected function defaults(Builder $q): void {}

    public function query(): Builder
    {
        $q = DB::table($this->table);
        foreach ($this->direct as $apply) {
            $apply($q);
        }
        $this->defaults($q);
        foreach ($this->filters as $apply) {
            $apply($q);
        }
        $this->direct = [];
        $this->filters = [];

        return $q;
    }

    /** $model->where(...), ->order_by(...): straight onto the query builder, before the model's defaults */
    public function direct(callable $apply): static
    {
        $this->direct[] = $apply;

        return $this;
    }

    /** $model->filter_where(...): after the model's defaults */
    public function filter(callable $apply): static
    {
        $this->filters[] = $apply;

        return $this;
    }

    public function where($column, $value): static
    {
        return $this->direct(fn (Builder $q) => $q->where($column, '=', $value));
    }

    public function get(): static
    {
        $this->rows = $this->query()->get()->all();

        return $this;
    }

    /** @return list<object> */
    public function result(): array
    {
        return $this->rows;
    }

    public function row()
    {
        return $this->rows[0] ?? null;
    }

    public function num_rows(): int
    {
        return count($this->rows);
    }

    public function get_by_id($id)
    {
        return $this->where($this->primaryKey, $id)->get()->row();
    }

    public function paginate(string $baseUrl, $offset = 0): void
    {
        $this->offset = $offset;
        $limit = get_setting('default_list_limit');
        $perPage = empty($limit) ? $this->defaultLimit : $limit;
        $this->rows = $this->query()->limit((int) $perPage)->offset((int) $this->offset)->get()->all();
        $this->total_rows = DB::selectOne('SELECT FOUND_ROWS() AS num_rows')->num_rows;
        $this->total_pages = ceil($this->total_rows / $perPage);
        $this->previous_offset = $this->offset - $perPage;
        $this->next_offset = $this->offset + $perPage;
        $this->last_offset = ($this->total_pages * $perPage) - $perPage;
    }

    /** prep_form(): the row's values for an edit form (only on a GET), false for an unknown id */
    public function prep_form($id = null)
    {
        if (! $_POST && $id) {
            $row = $this->get_by_id($id);
            if ($row) {
                foreach ($row as $key => $value) {
                    $this->form_values[$key] = $value;
                }

                return true;
            }

            return false;
        }
        if (! $id) {
            return true;
        }

        return null;
    }

    public function form_value($key, $escape = false)
    {
        $value = $this->form_values[$key] ?? '';

        return $escape ? htmlspecialchars($value) : $value;
    }

    public function set_form_value($key, $value): void
    {
        $this->form_values[$key] = $value;
    }

    /** run_validation(): every POST field becomes a form value, then the model's rules run (App\Ci\FormValidation) */
    public function run_validation(): bool
    {
        foreach (array_keys($_POST) as $key) {
            $this->form_values[$key] = $_POST[$key] ?? null;
        }
        $validation = \App\Ci\FormValidation::instance($this);
        $validation->set_rules($this->validation_rules());

        return $validation->run();
    }

    public function validation_rules(): array
    {
        return [];
    }

    /** db_array(): the POST fields the validation rules name */
    public function db_array(): array
    {
        $rules = $this->validation_rules();
        $data = [];
        foreach ($_POST as $key => $value) {
            if (array_key_exists($key, $rules)) {
                $data[$key] = $value;
            }
        }

        return $data;
    }

    protected ?string $dateCreatedField = null;

    protected ?string $dateModifiedField = null;

    /** MY_Model::save() and Response_Model::save() (the success flash) */
    public function save($id = null, ?array $data = null)
    {
        $data ??= $this->db_array();
        $now = date('Y-m-d H:i:s');
        if (! $id) {
            ci_session()->set_flashdata('alert_success', trans('record_successfully_created'));
            if ($this->dateCreatedField) {
                $data[$this->dateCreatedField] = $now;
            }
            if ($this->dateModifiedField) {
                $data[$this->dateModifiedField] = $now;
            }

            return DB::table($this->table)->insertGetId($data);
        }
        ci_session()->set_flashdata('alert_success', trans('record_successfully_updated'));
        if ($this->dateModifiedField) {
            $data[$this->dateModifiedField] = $now;
        }
        DB::table($this->table)->where($this->primaryKey, $id)->update($data);

        return $id;
    }

    public function delete($id): void
    {
        DB::table($this->table)->where($this->primaryKey, $id)->delete();
        ci_session()->set_flashdata('alert_success', trans('record_successfully_deleted'));
    }
}
