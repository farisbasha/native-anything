import Link from "next/link";
import dateFormatter from "../../helpers/dateFormatter";
import Avatar from "../Avatar";

function ArticleMeta({ author, children, createdAt }) {
  const { image, username } = author || {}; // the Link `state` that carried bio and counts has no Next.js equivalent

  return (
    <div className="article-meta">
      <Link href={`/profile/${username}`}>
        <Avatar alt={username} src={image} />
      </Link>
      <div className="info">
        <Link
          className="author"
          href={`/profile/${username}`}
        >
          {username}
        </Link>
        <span className="date">{dateFormatter(createdAt)}</span>
      </div>
      {children}
    </div>
  );
}

export default ArticleMeta;
