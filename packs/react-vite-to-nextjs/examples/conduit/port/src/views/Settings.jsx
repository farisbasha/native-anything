"use client";

import ContainerRow from "../components/ContainerRow";
import SettingsForm from "../components/SettingsForm";
import { useAuth } from "../context/AuthContext";

function Settings() {
  const { ready } = useAuth();

  return (
    <div className="settings-page">
      <ContainerRow type="page">
        <div className="col-md-6 offset-md-3 col-xs-12">
          <h1 className="text-xs-center">Your Settings</h1>
          {/* the form starts from the signed-in user: mount it once the saved session was read */}
          {ready && <SettingsForm />}
        </div>
      </ContainerRow>
    </div>
  );
}

export default Settings;
