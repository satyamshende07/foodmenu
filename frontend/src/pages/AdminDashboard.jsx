
import { useEffect, useState } from "react";
import api from "../services/api";

function AdminDashboard() {
  const [feedback, setFeedback] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const handleStatusChange = async (id, newStatus) => {
  try {
    await api.put(
      `/complaints/${id}/status?status=${newStatus}`
    );

    setComplaints((previousComplaints) =>
      previousComplaints.map((item) =>
        item.id === id
          ? { ...item, status: newStatus }
          : item
      )
    );

  } catch (error) {
    console.error("Failed to update complaint status:", error);
    alert("Unable to update complaint status. Please try again.");
  }
};

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const feedbackResponse = await api.get("/feedback");
        const complaintsResponse = await api.get("/complaints");

        setFeedback(feedbackResponse.data);
        setComplaints(complaintsResponse.data);
      } catch (error) {
        console.error("Failed to fetch admin data:", error);
      }
    };

    fetchAdminData();
  }, []);

  return (
    <div className="admin-dashboard">
      <h1>Admin Dashboard</h1>
      <p>Welcome to Crave & Co. Administration</p>

      {/* Dashboard Statistics */}
      <div className="admin-stats">
        <div className="admin-card">
          <h3>Total Feedback</h3>
          <h2>{feedback.length}</h2>
        </div>

        <div className="admin-card">
          <h3>Total Complaints</h3>
          <h2>{complaints.length}</h2>
        </div>
      </div>

      {/* Customer Feedback */}
      <div className="admin-section">
        <h2>Customer Feedback</h2>

        {feedback.length === 0 ? (
          <p>No feedback available.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Rating</th>
                <th>Message</th>
                <th>Submitted At</th>
              </tr>
            </thead>

            <tbody>
              {feedback.map((item) => (
                <tr key={item.id}>
                  <td>{item.rating} / 5</td>
                  <td>{item.message}</td>
                  <td>
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString()
                      : "N/A"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Customer Complaints */}
      <div className="admin-section">
        <h2>Customer Complaints</h2>

        {complaints.length === 0 ? (
          <p>No complaints available.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Category</th>
                <th>Message</th>
                <th>Status</th>
                <th>Submitted At</th>
              </tr>
            </thead>

            <tbody>
              {complaints.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.email}</td>
                  <td>{item.category}</td>
                  <td>{item.message}</td>
                  <td>
  <select
    value={item.status || "PENDING"}
    onChange={(event) =>
      handleStatusChange(item.id, event.target.value)
    }
  >
    <option value="PENDING">Pending</option>
    <option value="IN_PROGRESS">In Progress</option>
    <option value="RESOLVED">Resolved</option>
  </select>
</td>
                  <td>
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString()
                      : "N/A"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default AdminDashboard;
