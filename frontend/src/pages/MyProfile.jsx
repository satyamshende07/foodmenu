
import { useEffect, useState } from "react";
import { getUserProfile } from "../services/authService";


function MyProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await getUserProfile();
        setProfile(data);
      } catch (error) {
        console.error("Failed to fetch profile:", error);
        setError("Unable to load profile. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  if (loading) {
    return (
      <div className="profile-status">
        <div className="profile-loader"></div>
        <p>Loading your profile...</p>
      </div>
    );
  }

  if (error) {
    return <div className="profile-error">{error}</div>;
  }

  if (!profile) {
    return <div className="profile-error">Profile not found.</div>;
  }

  const initials = profile.username
    ? profile.username.slice(0, 2).toUpperCase()
    : "CC";

  return (
    <div className="profile-page">
      <div className="profile-header">
        <span className="profile-eyebrow">YOUR ACCOUNT</span>
        <h1>My Profile</h1>
        <p>Manage your Crave & Co. account details.</p>
      </div>

      <div className="profile-card">

        <div className="profile-top">
          <div className="profile-avatar">{initials}</div>

          <div className="profile-user-info">
            <h2>{profile.username}</h2>
            <span className="profile-role">
              {profile.role}
            </span>
          </div>
        </div>

        <div className="profile-divider"></div>

        <div className="profile-details-heading">
          <h3>Account Information</h3>
          <span>Personal details</span>
        </div>

        <div className="profile-detail">
          <div className="detail-icon">👤</div>
          <div>
            <span>Username</span>
            <strong>{profile.username}</strong>
          </div>
        </div>

        <div className="profile-detail">
          <div className="detail-icon">🛡️</div>
          <div>
            <span>Account Role</span>
            <strong>{profile.role}</strong>
          </div>
        </div>

        <div className="profile-detail">
          <div className="detail-icon">🆔</div>
          <div>
            <span>User ID</span>
            <strong className="profile-user-id">
              {profile.id}
            </strong>
          </div>
        </div>

        <div className="profile-footer">
          <span className="profile-status-dot"></span>
          Account information loaded successfully
        </div>

      </div>
    </div>
  );
}

export default MyProfile;
