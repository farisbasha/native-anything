import { useCallback, useEffect, useRef, useState } from 'react';

import { type Job, request } from '../api';
import { Footer, PublicNav } from '../Chrome';
import { mount } from '../mount';

/** The original's `truncateString`: it keeps one character more than it says (slice to n + 1), then adds "...". */
function truncateString(s: string, n: number) {
  if (s.length <= n) return s;
  return `${s.slice(0, n + 1)}...`;
}

const SLIDES = ['images/home1.jpg', 'images/home2.jpg', 'images/home3.jpg'];

/**
 * Bootstrap 4's carousel (`data-ride="carousel"`, carousel.01): the arrows and the indicators move `active`, and it slides on its
 * own every 5 s; a slide by hand restarts that interval. An indicator that loses `active` keeps an empty `class` attribute, as
 * Bootstrap's `removeClass` leaves it.
 */
function Carousel() {
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState<Set<number>>(() => new Set());
  const timer = useRef<number | undefined>(undefined);
  const go = useCallback((to: (i: number) => number) => {
    setActive((i) => {
      const next = (to(i) + SLIDES.length) % SLIDES.length;
      setTouched((t) => new Set(t).add(i));
      return next;
    });
  }, []);
  const cycle = useCallback(() => {
    window.clearInterval(timer.current);
    timer.current = window.setInterval(() => go((i) => i + 1), 5000);
  }, [go]);
  useEffect(() => {
    cycle();
    return () => window.clearInterval(timer.current);
  }, [cycle]);
  const slide = (to: (i: number) => number) => (e: React.MouseEvent) => {
    e.preventDefault();
    go(to);
    cycle();
  };
  return (
    <div id="carouselExampleCaptions" className="carousel slide" data-ride="carousel">
      <ol className="carousel-indicators">
        {SLIDES.map((_, n) => (
          <li
            key={n}
            data-target="#carouselExampleCaptions"
            data-slide-to={n}
            className={n === active ? 'active' : touched.has(n) || n === 0 ? '' : undefined}
            onClick={() => {
              go(() => n);
              cycle();
            }}
          />
        ))}
      </ol>
      <div className="carousel-inner">
        {SLIDES.map((src, n) => (
          <div key={src} className={n === active ? 'carousel-item active' : 'carousel-item'}>
            <img src={src} className="d-block w-100" alt="display image" />
          </div>
        ))}
      </div>{' '}
      <a className="carousel-control-prev" href="#carouselExampleCaptions" role="button" data-slide="prev" onClick={slide((i) => i - 1)}>
        <span className="carousel-control-prev-icon" aria-hidden="true" /> <span className="sr-only">Previous</span>
      </a>{' '}
      <a className="carousel-control-next" href="#carouselExampleCaptions" role="button" data-slide="next" onClick={slide((i) => i + 1)}>
        <span className="carousel-control-next-icon" aria-hidden="true" /> <span className="sr-only">Next</span>
      </a>
    </div>
  );
}

function JobCard({ job }: { job: Job }) {
  return (
    <div className="col-md-6" style={{ width: '30rem' }}>
      <div className="card">
        <div className="card-body">
          <h4 className="card-title">{job.title}</h4>
          <p className="card-text">{truncateString(job.description, 90)}</p>
          <p className="card-text">
            <span>#</span>
            <span className="price">{job.amount}</span> <span className="date">{job.posted_date}</span>
          </p>{' '}
          <a href={`single.html?id=${job.id}`} className="btn btn-view">
            View
          </a>
        </div>
      </div>
    </div>
  );
}

function Home() {
  const [jobs, setJobs] = useState<Job[]>([]);
  useEffect(() => {
    request<Job[]>('GET', '/jobs').then((list) => {
      if (list?.length) setJobs(list);
    });
  }, []);
  return (
    <>
      <PublicNav />
      <main>
        <div className="bd-example">
          <Carousel />
        </div>
        <div className="container">
          <div id="job_listing" className="row">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

mount(<Home />);
