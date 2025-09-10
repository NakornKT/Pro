import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

// ฟังก์ชันแปลงวันที่เป็น พ.ศ.
const toBuddhistYear = (date) => {
  const christianYear = date.getFullYear();
  const buddhistYear = christianYear + 543;
  const formattedDate = new Date(date);
  formattedDate.setFullYear(buddhistYear);
  return formattedDate.toLocaleString("th-TH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ฟังก์ชันแปลงวันที่ input (YYYY-MM-DD) เป็น พ.ศ. สำหรับแสดงผล
const formatInputDateToBuddhist = (dateString) => {
  if (!dateString) return "";
  const date = new Date(dateString);
  const buddhistYear = date.getFullYear() + 543;
  return `${buddhistYear}-${(date.getMonth() + 1)
    .toString()
    .padStart(2, "0")}-${date.getDate().toString().padStart(2, "0")}`;
};

// ฟังก์ชันแปลง พ.ศ. กลับเป็น ค.ศ. สำหรับส่ง API
const convertBuddhistToChristian = (buddhistDateString) => {
  if (!buddhistDateString) return "";
  const [year, month, day] = buddhistDateString.split("-").map(Number);
  const christianYear = year - 543;
  return `${christianYear}-${month.toString().padStart(2, "0")}-${day
    .toString()
    .padStart(2, "0")}`;
};

function PatientDashboard({ user }) {
  const [dashboardData, setDashboardData] = useState([]);
  console.log(dashboardData)
  const [appointments, setAppointments] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [showPostponeForm, setShowPostponeForm] = useState(false);
  const [newAppointmentDate, setNewAppointmentDate] = useState("");
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const token = localStorage.getItem("token"); // ดึง token จาก localStorage

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await fetch(
          `http://localhost:5001/api/patients/dashboard?username=${user.username}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`, // แนบ token
            },
          }
        );
        const data = await response.json();
        if (response.ok) {
          setDashboardData(data);
          console.log("APIdashboardData:", data);
        } else {
          setError(data.error || "ไม่สามารถดึงข้อมูลแดชบอร์ดได้");
        }
      } catch (error) {
        console.error("Fetch error:", error);
        
        setError("เกิดข้อผิดพลาดเครือข่าย กรุณาลองใหม่");
      }
    };

    const fetchAppointments = async () => {
      try {
        const response = await fetch(
          `http://localhost:5001/api/patients/appointments?userId=${user.userId}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`, // แนบ token
            },
          }
        );
        const data = await response.json();
        if (response.ok) {
          setAppointments(data.appointments || []);
        }
      } catch (error) {
        console.error("Fetch appointments error:", error);
      }
    };

    const fetchReceipts = async () => {
      try {
        const response = await fetch(
          `http://localhost:5001/api/patients/receipts?userId=${user.userId}&status=completed`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`, // แนบ token
            },
          }
        );
        const data = await response.json();
        if (response.ok) {
          setReceipts(data.receipts || []);
        }
      } catch (error) {
        console.error("Fetch receipts error:", error);
      }
    };

    if (user && user.username) {
      fetchDashboardData();
      fetchAppointments();
      fetchReceipts();
    }
  }, [user]);

  // Generate available appointment slots based on the day
  const generateAppointmentSlots = (date) => {
    const dayOfWeek = new Date(date).getDay();
    const slots = [];
    const baseDate = new Date(date);

    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      let currentTime = new Date(baseDate);
      currentTime.setHours(13, 0, 0, 0);
      const endTime = new Date(baseDate);
      endTime.setHours(19, 40, 0, 0);
      while (currentTime <= endTime) {
        slots.push(new Date(currentTime));
        currentTime.setMinutes(currentTime.getMinutes() + 20);
      }
    } else if (dayOfWeek === 0 || dayOfWeek === 6) {
      let currentTime = new Date(baseDate);
      currentTime.setHours(10, 0, 0, 0);
      const endTime = new Date(baseDate);
      endTime.setHours(17, 40, 0, 0);
      while (currentTime <= endTime) {
        slots.push(new Date(currentTime));
        currentTime.setMinutes(currentTime.getMinutes() + 20);
      }
    }
    return slots;
  };

  const handleConfirmAppointment = async (apptId) => {
    try {
      const response = await fetch(
        `http://localhost:5001/api/patients/appointments/confirm/${apptId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`, // แนบ token
          },
        }
      );
      if (response.ok) {
        setAppointments(
          appointments.map((appt) =>
            appt.id === apptId ? { ...appt, status: "CONFIRMED" } : appt
          )
        );
      }
    } catch (error) {
      console.error("Confirm error:", error);
    }
  };

  const handlePostponeAppointment = async (apptId) => {
    if (newAppointmentDate) {
      try {
        const christianDate = convertBuddhistToChristian(
          newAppointmentDate.split("T")[0]
        );
        const response = await fetch(
          `http://localhost:5001/api/patients/appointments/postpone/${apptId}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`, // แนบ token
            },
            body: JSON.stringify({
              newDate: new Date(
                christianDate + "T" + newAppointmentDate.split("T")[1]
              ),
            }),
          }
        );
        if (response.ok) {
          setAppointments(
            appointments.map((appt) =>
              appt.id === apptId
                ? { ...appt, dateTime: new Date(christianDate) }
                : appt
            )
          );
          setShowPostponeForm(false);
          setNewAppointmentDate("");
          setSelectedAppointment(null);
        }
      } catch (error) {
        console.error("Postpone error:", error);
      }
    }
  };

  const handleCancelAppointment = async (apptId) => {
    try {
      const response = await fetch(
        `http://localhost:5001/api/patients/appointments/cancel/${apptId}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`, // แนบ token
          },
        }
      );
      if (response.ok) {
        setAppointments(appointments.filter((appt) => appt.id !== apptId));
      }
    } catch (error) {
      console.error("Cancel error:", error);
    }
  };

  const handleBookAppointment = async () => {
    if (selectedAppointment) {
      try {
        const christianDate = convertBuddhistToChristian(
          selectedAppointment.toISOString().split("T")[0]
        );
        const response = await fetch(
          `http://localhost:5001/api/patients/appointments/book`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`, // แนบ token
            },
            body: JSON.stringify({
              userId: user.userId,
              dateTime: new Date(
                christianDate +
                  "T" +
                  selectedAppointment.toISOString().split("T")[1]
              ),
            }),
          }
        );
        const newAppt = await response.json();
        if (response.ok) {
          setAppointments([...appointments, newAppt]);
          setSelectedAppointment(null);
        }
      } catch (error) {
        console.error("Book error:", error);
      }
    }
  };

  if (error) return <p className="text-red-500">{error}</p>;
  if (!dashboardData) return <p>กำลังโหลด...</p>;

  return (
    <div className="container mx-auto p-4 bg-gradient-to-r from-blue-50 to-indigo-50 min-h-screen">
      <div className="bg-white shadow-md rounded-lg p-6 mb-6">
        <h2 className="text-3xl font-bold mb-4 text-indigo-600">
          แดชบอร์ดผู้ป่วย
        </h2>
        <p className="text-lg mb-2">
     ชื่อ-นามสกุล: {dashboardData?.fullName || "ไม่พบชื่อ"}
</p>
<p className="text-lg mb-4">
  รหัสประจำตัวคนไข้: {dashboardData?.userId || "-"}
</p>

        {/* Appointment Booking Form */}
        <div className="bg-white shadow-md rounded-lg p-6 mb-6">
          <h3 className="text-2xl font-bold mb-4 text-indigo-600">
            จองนัดหมาย
          </h3>
          <input
            type="date"
            value={
              selectedAppointment
                ? formatInputDateToBuddhist(
                    selectedAppointment.toISOString().split("T")[0]
                  )
                : ""
            }
            onChange={(e) => {
              const christianDate = convertBuddhistToChristian(e.target.value);
              const slots = generateAppointmentSlots(christianDate);
              setSelectedAppointment(slots[0] || null);
              setNewAppointmentDate("");
            }}
            className="border p-2 mb-2 rounded w-full focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
          {selectedAppointment && (
            <select
              value={selectedAppointment.toISOString()}
              onChange={(e) => setSelectedAppointment(new Date(e.target.value))}
              className="border p-2 mb-2 rounded w-full focus:outline-none focus:ring-2 focus:ring-indigo-300"
            >
              {generateAppointmentSlots(
                convertBuddhistToChristian(
                  new Date(selectedAppointment).toISOString().split("T")[0]
                )
              ).map((slot) => (
                <option key={slot.toISOString()} value={slot.toISOString()}>
                  {slot.toLocaleTimeString("th-TH", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={handleBookAppointment}
            disabled={!selectedAppointment}
            className="bg-green-500 text-white p-2 rounded mr-2 disabled:bg-gray-300 hover:bg-green-600 transition duration-200"
          >
            จองนัด
          </button>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-lg p-6 mb-6">
        <h3 className="text-2xl font-bold mb-4 text-indigo-600">
          วันที่นัดหมาย
        </h3>
        {appointments.length > 0 ? (
          appointments.map((appt) => (
            <div key={appt.id} className="border-b py-4">
              <p>วันที่: {toBuddhistYear(new Date(appt.dateTime))}</p>
              <p>
                สถานะ:{" "}
                {appt.status === "PENDING"
                  ? "รอยืนยัน"
                  : appt.status === "CONFIRMED"
                  ? "ยืนยันแล้ว"
                  : appt.status === "CANCELLED"
                  ? "ยกเลิก"
                  : "รอ"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  onClick={() => handleConfirmAppointment(appt.id)}
                  disabled={new Date(appt.dateTime) - new Date() > 86400000} // 1 day before
                  className="bg-green-500 text-white p-2 rounded disabled:bg-gray-300 hover:bg-green-600 transition duration-200"
                >
                  ยืนยันนัด
                </button>
                <button
                  onClick={() => {
                    setShowPostponeForm(true);
                    setSelectedAppointment(new Date(appt.dateTime));
                    setNewAppointmentDate(
                      new Date(appt.dateTime).toISOString()
                    );
                  }}
                  className="bg-yellow-500 text-white p-2 rounded hover:bg-yellow-600 transition duration-200"
                >
                  เลื่อนนัด
                </button>
                {showPostponeForm &&
                  selectedAppointment &&
                  appt.id === selectedAppointment.id && (
                    <div className="mt-2 flex gap-2">
                      <select
                        value={newAppointmentDate}
                        onChange={(e) => setNewAppointmentDate(e.target.value)}
                        className="border p-2 rounded focus:outline-none focus:ring-2 focus:ring-indigo-300"
                      >
                        {generateAppointmentSlots(
                          convertBuddhistToChristian(
                            new Date(selectedAppointment)
                              .toISOString()
                              .split("T")[0]
                          )
                        ).map((slot) => (
                          <option
                            key={slot.toISOString()}
                            value={slot.toISOString()}
                          >
                            {slot.toLocaleTimeString("th-TH", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handlePostponeAppointment(appt.id)}
                        className="bg-blue-500 text-white p-2 rounded hover:bg-blue-600 transition duration-200"
                      >
                        ยืนยันเลื่อนนัด
                      </button>
                    </div>
                  )}
                <button
                  onClick={() => handleCancelAppointment(appt.id)}
                  className="bg-red-500 text-white p-2 rounded hover:bg-red-600 transition duration-200"
                >
                  ยกเลิกนัด
                </button>
              </div>
            </div>
          ))
        ) : (
          <p>ไม่มีวันที่นัดหมาย</p>
        )}
      </div>

      <div className="bg-white shadow-md rounded-lg p-6">
        <h3 className="text-2xl font-bold mb-4 text-indigo-600">
          ใบเสร็จชำระเงินย้อนหลัง (สถานะเสร็จสมบูรณ์)
        </h3>
        {receipts.length > 0 ? (
          receipts.map((receipt) => (
            <div key={receipt.id} className="border-b py-4">
              <p>วันที่: {toBuddhistYear(new Date(receipt.date))}</p>
              <p>ยอด: {receipt.amount.toLocaleString("th-TH")} บาท</p>
              <p>สถานะ: เสร็จสมบูรณ์</p>
            </div>
          ))
        ) : (
          <p>ไม่มีใบเสร็จย้อนหลัง</p>
        )}
      </div>
    </div>
  );
}

export default PatientDashboard;
