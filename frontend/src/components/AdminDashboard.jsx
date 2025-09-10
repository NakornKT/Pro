import React, { useState, useEffect } from "react";
import Report from "./Report";

function AdminDashboard({ user }) {
  const [users, setUsers] = useState([]);
  const [showReport, setShowReport] = useState(false);
  const token = localStorage.getItem("token");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const responseUsers = await fetch(
          `http://localhost:5001/api/admin/users`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const dataUsers = await responseUsers.json();
        if (responseUsers.ok) {
          setUsers(dataUsers);
        }
      } catch (error) {
        console.error("Fetch error:", error);
      }
    };
    fetchData();
  }, []);

  const handleChangeRole = async (userId, newRole) => {
    try {
      const response = await fetch(
        `http://localhost:5001/api/admin/change-role`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ userId, role: newRole }),
        }
      );
      if (response.ok) {
        console.log(`Role changed successfully for user ${userId}`);
        setUsers((prevUsers) =>
          prevUsers.map((user) =>
            user.userId === userId ? { ...user, role: newRole } : user
          )
        );
      } else {
        console.error("Failed to change role");
      }
    } catch (error) {
      console.error("Error changing role:", error);
    }
  };

  return (
    <div className="container mx-auto p-4 bg-gradient-to-r from-purple-50 to-pink-50 min-h-screen">
      <nav className="bg-white shadow-md rounded-lg p-4 mb-6 flex justify-between items-center">
        <h2 className="text-3xl font-bold text-purple-600">Admin Dashboard</h2>
        <button
          onClick={() => setShowReport(!showReport)}
          className="bg-purple-500 text-white px-4 py-2 rounded hover:bg-purple-600"
        >
          {showReport ? "ซ่อน Report" : "แสดง Report"}
        </button>
      </nav>

      {!showReport && (
        <div className="bg-white shadow-md rounded-lg p-6">
          <h3 className="text-2xl font-bold mb-4 text-purple-600">จัดการ Role</h3>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100">
                <th className="border p-2">ไอดี</th>
                <th className="border p-2">ชื่อ</th>
                <th className="border p-2">นามสกุล</th>
                <th className="border p-2">Role</th>
                <th className="border p-2">บันทึก</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const [newRole, setNewRole] = useState(user.role || "");
                return (
                  <tr key={user.userId} className="border">
                    <td className="border p-2">{user.userId}</td>
                    <td className="border p-2">{user.firstName || "N/A"}</td>
                    <td className="border p-2">{user.lastName || "N/A"}</td>
                    <td className="border p-2">
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value)}
                        className="border p-1 w-full rounded"
                      >
                        <option value="admin">Admin</option>
                        <option value="doctor">Doctor</option>
                        <option value="staff">Staff</option>
                      </select>
                    </td>
                    <td className="border p-2">
                      <button
                        onClick={() => handleChangeRole(user.userId, newRole)}
                        className="bg-green-500 text-white p-1 rounded hover:bg-green-600"
                        disabled={newRole === user.role}
                      >
                        บันทึก
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showReport && (
        <Report userRole="admin" userId={user.userId} reportType="appointment" />
      )}
    </div>
  );
}

export default AdminDashboard;