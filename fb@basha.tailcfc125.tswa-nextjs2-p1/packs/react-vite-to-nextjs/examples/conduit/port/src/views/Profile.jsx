"use client";

import { useParams } from "next/navigation";
import AuthorInfo from "../components/AuthorInfo";
import ContainerRow from "../components/ContainerRow";
import NavItem from "../components/NavItem";

function Profile({ children }) {
  const { username } = useParams();

  return (
    <div className="profile-page">
      <div className="user-info">
        <ContainerRow>
          <AuthorInfo />
        </ContainerRow>
      </div>

      <ContainerRow>
        <div className="col-xs-12 col-md-10 offset-md-1">
          <div className="articles-toggle">
            <ul className="nav nav-pills outline-active">
              <NavItem text="My Articles" url={`/profile/${username}`} />
              <NavItem
                text="Favorited Articles"
                url={`/profile/${username}/favorites`}
              />
            </ul>
          </div>
          {children}
        </div>
      </ContainerRow>
    </div>
  );
}

export default Profile;
