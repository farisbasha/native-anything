select username, row_number() over (partition by username order by id) as n, path_info, failures_since_start from axes_accessattempt
