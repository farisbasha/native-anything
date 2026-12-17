import { useEffect, useState } from 'react';

import { type Job, request } from '../api';
import { Footer, PublicNav } from '../Chrome';
import { mount } from '../mount';

/**
 * One field as the browser builds it from the original's `<p><h6>Label</h6>value</p>`: a heading cannot sit inside a paragraph,
 * so the parser closes the paragraph before the heading and turns the stray `</p>` into a new empty paragraph (dom.16).
 */
function Field({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className={className}>
      <p />
      <h6>{label}</h6>
      {value}
      <p />
    </div>
  );
}

function Single() {
  const [job, setJob] = useState<Job | undefined>(undefined);
  useEffect(() => {
    // the original reads the id from the address by hand: the part after "?", without its first three characters ("id=")
    const jobId = window.location.href.split('?')[1].slice(3);
    request<Job[]>('GET', '/jobs').then((list) => {
      // eslint-disable-next-line eqeqeq -- the original compares with ==, a number id against the string from the address
      if (list?.length) setJob(list.find((j) => j.id == jobId));
    });
  }, []);
  return (
    <>
      <PublicNav />
      <main className="mt-3">
        <div className="container">
          <div className="wrapper pt-5 pb-5">
            {job && (
              <>
                <div className="row">
                  <div className="col-md-8 offset-md-2">
                    <h2>{job.title}</h2>
                  </div>
                </div>
                <div className="row">
                  <div className="col-md-8 offset-md-2">
                    <p>{job.description}</p>
                  </div>
                </div>
                <div className="row">
                  <Field className="col-sm-6 col-md-4 offset-md-2" label="Posted Date" value={job.posted_date} />
                  <Field className="col-sm-6 col-md-4" label="Job Type" value={job.job_type} />
                </div>
                <div className="row">
                  <Field className="col-sm-6 col-md-4 offset-md-2" label="Industry" value={job.industry} />
                  <Field className="col-sm-6 col-md-4" label="Company" value={job.company} />
                </div>
                <div className="row">
                  <Field className="col-sm-6 col-md-4 offset-md-2" label="Location" value={job.location} />
                  <Field className="col-sm-6 col-md-4" label="Salary" value={`#${job.amount}`} />
                </div>
              </>
            )}
          </div>
        </div>
      </main>
      <Footer className="mt-3" />
    </>
  );
}

mount(<Single />);
