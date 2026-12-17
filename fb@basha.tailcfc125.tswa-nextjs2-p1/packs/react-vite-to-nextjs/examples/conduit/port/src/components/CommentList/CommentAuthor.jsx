import Link from "next/link";
import Avatar from "../Avatar";

function CommentAuthor({ image, username }) {
  return (
    <>
      <Link className="comment-author" href={`/profile/${username}`}>
        <Avatar alt={username} className="comment-author-img" src={image} />
      </Link>{" "}
      <Link className="comment-author" href={`/profile/${username}`}>
        {username}
      </Link>
    </>
  );
}
export default CommentAuthor;
