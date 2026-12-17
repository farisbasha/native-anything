"use client";

import Markdown from "markdown-to-jsx";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import ArticleMeta from "../components/ArticleMeta";
import ArticlesButtons from "../components/ArticlesButtons";
import ArticleTags from "../components/ArticleTags";
import BannerContainer from "../components/BannerContainer";
import { useAuth } from "../context/AuthContext";
import getArticle from "../services/getArticle";
import CommentsSection from "./CommentsSection";

function Article() {
  const [article, setArticle] = useState({});
  const { title, body, tagList, createdAt, author } = article || {};
  const { headers, isAuth, ready } = useAuth();
  const router = useRouter();
  const { slug } = useParams();

  // Link `state` (the article the list already had) does not exist in Next.js: always ask the API, once the session is read.
  useEffect(() => {
    if (!ready) return;

    getArticle({ slug, headers })
      .then(setArticle)
      .catch((error) => {
        console.error(error);
        router.replace("/not-found");
      });
  }, [isAuth, ready, slug, headers, router]);

  return (
    <div className="article-page">
      <BannerContainer>
        <h1>{title}</h1>
        <ArticleMeta author={author} createdAt={createdAt}>
          <ArticlesButtons article={article} setArticle={setArticle} />
        </ArticleMeta>
      </BannerContainer>

      <div className="container page">
        <div className="row article-content">
          <div className="col-md-12">
            {body && <Markdown options={{ forceBlock: true }}>{body}</Markdown>}
            <ArticleTags tagList={tagList} />
          </div>
        </div>

        <hr />

        <div className="article-actions">
          <ArticleMeta author={author} createdAt={createdAt}>
            <ArticlesButtons article={article} setArticle={setArticle} />
          </ArticleMeta>
        </div>

        <CommentsSection />
      </div>
    </div>
  );
}

export default Article;
