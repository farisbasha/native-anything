import { year } from '../format';
import { SrefLink } from './Link';

export function Footer() {
  return (
    <app-footer>
      <footer>
        {'\n  '}
        <div className="container">
          {'\n    '}
          <SrefLink className="logo-font" to="/">
            conduit
          </SrefLink>
          {'\n    '}
          <span className="attribution">
            {`\n      © ${year(new Date())}.\n      An interactive learning project from `}
            <a href="https://thinkster.io">Thinkster</a>
            {'.\n      Code licensed under MIT.\n    '}
          </span>
          {'\n  '}
        </div>
        {'\n'}
      </footer>
      {'\n'}
    </app-footer>
  );
}
