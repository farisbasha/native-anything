import { type CSSProperties, type FormEvent, type RefObject, useEffect, useRef, useState } from 'react';

import { type Job, request, storedUser } from '../api';
import { Footer } from '../Chrome';
import { mount } from '../mount';

/**
 * jQuery's `fadeIn` / `fadeOut` (dom.13): opacity eased with "swing" over 400 ms, timed with `Date.now()` on animation frames, and
 * the same end state: a faded-out element gets `display: none`, a faded-in one keeps no inline style. Fading a hidden element out
 * or a shown one in changes nothing visible.
 */
function useFade(initiallyShown: boolean): [CSSProperties, () => void, () => void] {
  const [style, setStyle] = useState<CSSProperties>(initiallyShown ? {} : { display: 'none' });
  const shown = useRef(initiallyShown);
  const run = useRef(0);
  const animate = (show: boolean) => {
    const id = ++run.current;
    // jQuery skips a fadeIn of a shown element and a fadeOut of a hidden one
    if (show === shown.current) return;
    const from = show ? 0 : 1;
    const to = show ? 1 : 0;
    shown.current = show;
    const start = Date.now();
    const frame = () => {
      if (id !== run.current) return;
      const p = Math.min(1, (Date.now() - start) / 400);
      const eased = 0.5 - Math.cos(p * Math.PI) / 2;
      const opacity = from + (to - from) * eased;
      if (p < 1) {
        // while it fades the element keeps its own display (a table stays a table)
        setStyle({ opacity });
        requestAnimationFrame(frame);
      } else setStyle(show ? {} : { display: 'none' });
    };
    requestAnimationFrame(frame);
  };
  return [style, () => animate(true), () => animate(false)];
}

const JOB_TYPES = ['Part Time', 'Full Time', 'Contract'];
const INDUSTRIES = ['IT & Software Development', 'Education', 'Entertainment'];

/** A select whose options' texts live in state: the original's update form renames the selected option (dom.14). */
function Select({ id, labels, selectRef }: { id: string; labels: string[]; selectRef?: RefObject<HTMLSelectElement | null> }) {
  return (
    <select className="custom-select my-1 mr-sm-2" id={id} ref={selectRef}>
      {labels.map((l, i) => (
        <option key={i} value={String(i + 1)}>
          {l}
        </option>
      ))}
    </select>
  );
}

/** The text of the selected option, which the original sends instead of its value (dom.15). */
const selectedText = (s: HTMLSelectElement | null) => s?.selectedOptions[0]?.text ?? '';

function Row({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="form-group row">
      <label htmlFor={htmlFor} className="col-sm-2 col-md-1 offset-md-3 col-form-label">
        {label}
      </label>
      <div className="col-sm-10 col-md-6">{children}</div>
    </div>
  );
}

function Dashboard() {
  const [user] = useState(storedUser);
  const allowed = !!(user && user.is_admin);
  const [rows, setRows] = useState<Job[]>([]);
  const [toast, setToast] = useState<{ text: string; cls: '' | 'error' | 'success' }>({ text: '', cls: '' });
  const [createStyle, createIn, createOut] = useFade(false);
  const [tableStyle, tableIn, tableOut] = useFade(true);
  const [editStyle, editIn, editOut] = useFade(false);
  const [typeLabels, setTypeLabels] = useState(JOB_TYPES);
  const [industryLabels, setIndustryLabels] = useState(INDUSTRIES);
  const create = useRef<HTMLFormElement>(null);
  const edit = useRef<HTMLFormElement>(null);
  const typeU = useRef<HTMLSelectElement>(null);
  const industryU = useRef<HTMLSelectElement>(null);

  // getJobListing(): GET /jobs, rows added to what the table holds
  const getJobListing = () =>
    request<Job[]>('GET', '/jobs').then((list) => {
      if (list?.length) setRows((r) => [...r, ...list]);
    });
  // the toast: one class at a time, and a success or error class is taken off again after 5 s
  const showToast = (text: string, cls: 'error' | 'success') => {
    setToast({ text, cls });
    window.setTimeout(() => setToast((t) => (t.cls === cls ? { ...t, cls: '' } : t)), 5000);
  };
  const backToTable = () => {
    editOut();
    createOut();
    tableIn();
  };

  useEffect(() => {
    if (!allowed) {
      window.location.href = 'signin.html';
      return;
    }
    getJobListing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const field = (form: HTMLFormElement | null, id: string) =>
    (form?.querySelector(`#${id}`) as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? '';

  const submitCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!allowed) return;
    const f = create.current;
    const title = field(f, 'title');
    const description = field(f, 'description');
    const job_type = selectedText(f?.querySelector('#job_type') ?? null);
    const industry = selectedText(f?.querySelector('#industry') ?? null);
    const company = field(f, 'company');
    const amount = field(f, 'amount');
    const location = field(f, 'location');
    if (!title || !description || !company || !job_type || !industry || !amount || !location) {
      showToast('All fields are required', 'error');
      return;
    }
    const date = new Date();
    const newJob = {
      title,
      description,
      company,
      job_type,
      industry,
      amount,
      location,
      posted_date: `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`,
      posted_by: user?.id,
    };
    request('POST', '/jobs', newJob).then((res) => {
      if (res === undefined) return;
      setRows([]);
      getJobListing();
      backToTable();
      showToast('Job successfully created', 'success');
    });
  };

  const openEdit = (jobId: Job['id']) => {
    createOut();
    tableOut();
    editIn();
    request<Job>('GET', `/jobs/${jobId}`).then((job) => {
      if (!job) return;
      const f = edit.current;
      const set = (id: string, v: unknown) => {
        const el = f?.querySelector(`#${id}`) as HTMLInputElement | null;
        if (el) el.value = String(v ?? '');
      };
      set('title_u', job.title);
      set('description_u', job.description);
      // `$('#job_type_u option:selected').text(x)` renames the option that is selected; nothing is selected by it
      const ti = typeU.current?.selectedIndex ?? 0;
      setTypeLabels((l) => l.map((x, i) => (i === ti ? job.job_type : x)));
      const ii = industryU.current?.selectedIndex ?? 0;
      setIndustryLabels((l) => l.map((x, i) => (i === ii ? job.industry : x)));
      set('company_u', job.company);
      set('amount_u', job.amount);
      set('location_u', job.location);
      set('job_id', job.id);
    });
  };

  const submitEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!allowed) return;
    const f = edit.current;
    const jobId = field(f, 'job_id');
    const formData = {
      title: field(f, 'title_u'),
      description: field(f, 'description_u'),
      company: field(f, 'company_u'),
      job_type: selectedText(typeU.current),
      industry: selectedText(industryU.current),
      amount: field(f, 'amount_u'),
      location: field(f, 'location_u'),
    };
    request('PATCH', `/jobs/${jobId}`, formData).then((res) => {
      if (res === undefined) return;
      setRows([]);
      getJobListing();
      backToTable();
      showToast('Job successfully updated', 'success');
    });
  };

  const remove = (jobId: Job['id']) =>
    request('DELETE', `/jobs/${jobId}`).then((res) => {
      if (res === undefined) return;
      setRows((r) => r.filter((j) => j.id !== jobId));
      showToast('Job successfully deleted', 'success');
    });

  const logout = (e: React.MouseEvent) => {
    e.preventDefault();
    if (storedUser()) {
      localStorage.removeItem('jsonServerUser');
      window.location.href = 'signin.html';
    }
  };

  return (
    <>
      <nav>
        <span>logo</span>{' '}
        <button className="float-right btn-logout" id="logout" onClick={logout}>
          Logout
        </button>
      </nav>
      <main>
        <div className="container mt-2">
          <div className="row mb-3">
            <div className="col-md-12 px-0">
              <button
                className="btn btn-view"
                id="job_registration_btn"
                onClick={() => {
                  if (!allowed) return;
                  editOut();
                  tableOut();
                  createIn();
                }}
              >
                Create Job
              </button>{' '}
              <button
                className="btn btn-view"
                id="job_listing_btn"
                onClick={(e) => {
                  if (!allowed) return;
                  e.preventDefault();
                  backToTable();
                }}
              >
                Job Listings
              </button>
            </div>
          </div>
          <h6 id="toast" className={`col-sm-10 offset-md-3 col-md-8 text-center${toast.cls ? ` ${toast.cls}` : ''}`}>
            {toast.text}
          </h6>
          <form id="createJobForm" className="mt-4 mb-5" style={createStyle} ref={create} onSubmit={submitCreate}>
            <Row label="Job Title" htmlFor="title">
              <input type="text" className="form-control" id="title" required />
            </Row>
            <Row label="Job Type" htmlFor="job_type">
              <Select id="job_type" labels={JOB_TYPES} />
            </Row>
            <Row label="Description" htmlFor="description">
              <textarea className="form-control" id="description" rows={3} required />
            </Row>
            <Row label="Industry" htmlFor="industry">
              <Select id="industry" labels={INDUSTRIES} />
            </Row>
            <Row label="Company" htmlFor="company">
              <input type="text" className="form-control" id="company" required />
            </Row>
            <Row label="Location" htmlFor="location">
              <input type="text" className="form-control" id="location" required />
            </Row>
            <Row label="Salary" htmlFor="amount">
              <input type="text" className="form-control" id="amount" required />
            </Row>
            <div className="form-group row">
              <div className="col-sm-10 col-md-6 offset-md-3">
                <input type="submit" className="btn btn-view" value="Create Job" />
              </div>
            </div>
          </form>
          <div className="row">
            <table id="job_listing_table" className="table table-bordered mt-4" style={tableStyle}>
              <thead className="thead-light">
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">JOB TITLE</th>
                  <th scope="col">COMPANY</th>
                  <th scope="col">ACTIONS</th>
                </tr>
              </thead>
              <tbody id="job_listing_summary">
                {rows.map((job) => (
                  <tr key={job.id} id={`job_record_${job.id}`}>
                    <th scope="row">{job.id}</th>
                    <td>{job.title}</td>
                    <td>{job.company}</td>
                    <td>
                      <button className="edit btn btn-light mr-3" data-id={job.id} onClick={() => allowed && openEdit(job.id)}>
                        Update
                      </button>
                      <button className="delete btn btn-danger" data-id={job.id} onClick={() => allowed && remove(job.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form id="editJobForm" className="mt-4 mb-5" style={editStyle} ref={edit} onSubmit={submitEdit}>
            <Row label="Job Title" htmlFor="title_u">
              <input type="text" className="form-control" id="title_u" />
            </Row>
            <Row label="Job Type" htmlFor="job_type_u">
              <Select id="job_type_u" labels={typeLabels} selectRef={typeU} />
            </Row>
            <Row label="Description" htmlFor="description_u">
              <textarea className="form-control" id="description_u" rows={3} />
            </Row>
            <Row label="Industry" htmlFor="industry_u">
              <Select id="industry_u" labels={industryLabels} selectRef={industryU} />
            </Row>
            <Row label="Company" htmlFor="company_u">
              <input type="text" className="form-control" id="company_u" />
            </Row>
            <Row label="Location" htmlFor="location_u">
              <input type="text" className="form-control" id="location_u" />
            </Row>
            <Row label="Salary" htmlFor="amount_u">
              <input type="text" className="form-control" id="amount_u" />
            </Row>
            <div className="form-group row">
              <div className="col-sm-10 col-md-6 offset-md-3">
                <input id="job_id" type="hidden" /> <input type="submit" className="btn btn-view" value="Update" />
              </div>
            </div>
          </form>
        </div>
      </main>
      <Footer />
    </>
  );
}

mount(<Dashboard />);
