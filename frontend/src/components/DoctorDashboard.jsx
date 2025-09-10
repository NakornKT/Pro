import React, { useState, useEffect } from "react";
import DatePicker from "react-datepicker"; // ต้องติดตั้ง: npm install react-datepicker
import "react-datepicker/dist/react-datepicker.css";
import html2pdf from "html2pdf.js"; // ต้องติดตั้ง: npm install html2pdf.js
import Report from "./Report";

function DoctorDashboard({ user }) {
  const [patients, setPatients] = useState({
    total: 0,
    arrived: 0,
    notArrived: 0,
  });
  const [incomeSummary, setIncomeSummary] = useState([]);
  const [treatmentHistory, setTreatmentHistory] = useState([]);
  const [appointments, setAppointments] = useState([]); // เก็บข้อมูลนัดหมาย
  const [showReport, setShowReport] = useState(false);
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [searchPatientId, setSearchPatientId] = useState(""); // สำหรับค้นหาคนไข้
  const [appointmentStartDate, setAppointmentStartDate] = useState(null); // วันที่เริ่มต้นนัดหมาย
  const [appointmentEndDate, setAppointmentEndDate] = useState(null); // วันที่สิ้นสุดนัดหมาย
  const [billAmount, setBillAmount] = useState(""); // เก็บจำนวนเงินวางบิล
  const [selectedTreatment, setSelectedTreatment] = useState(""); // สำหรับหัตถการ
  const token = localStorage.getItem("token");

  useEffect(() => {
    const fetchData = async () => {
      try {
        // ดึงข้อมูลผู้ป่วย
        const responsePatients = await fetch(
          `http://localhost:5001/api/doctor/patients?userId=${user.userId}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const dataPatients = await responsePatients.json();
        if (responsePatients.ok) {
          setPatients(dataPatients);
        }

        // ดึงข้อมูลรายได้ตามช่วงวันที่
        const responseIncome = await fetch(
          `http://localhost:5001/api/doctor/income?userId=${user.userId}&startDate=${startDate?.toISOString().split("T")[0]}&endDate=${endDate?.toISOString().split("T")[0]}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const dataIncome = await responseIncome.json();
        if (responseIncome.ok) {
          setIncomeSummary(dataIncome);
        }

        // ดึงประวัติการรักษา
        const responseHistory = await fetch(
          `http://localhost:5001/api/doctor/treatment-history?userId=${user.userId}&startDate=${startDate?.toISOString().split("T")[0]}&endDate=${endDate?.toISOString().split("T")[0]}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const dataHistory = await responseHistory.json();
        if (responseHistory.ok) {
          setTreatmentHistory(dataHistory);
        }

        // ดึงข้อมูลนัดหมายตามช่วงวันที่
        const responseAppointments = await fetch(
          `http://localhost:5001/api/doctor/appointments?userId=${user.userId}&startDate=${appointmentStartDate?.toISOString().split("T")[0]}&endDate=${appointmentEndDate?.toISOString().split("T")[0]}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const dataAppointments = await responseAppointments.json();
        if (responseAppointments.ok) {
          setAppointments(dataAppointments);
        }
      } catch (error) {
        console.error("Fetch error:", error);
      }
    };
    fetchData();
  }, [user.userId, startDate, endDate, appointmentStartDate, appointmentEndDate]);

  const handleAddTreatment = () => {
    console.log("Add treatment clicked for patient:", searchPatientId);
  };

  const handleEditBill = () => {
    console.log("Edit bill clicked for patient:", searchPatientId, "Amount:", billAmount, "Treatment:", selectedTreatment);
  };

  const handleReschedule = () => {
    console.log("Reschedule clicked for patient:", searchPatientId);
  };

  const handleSaveBill = async () => {
    try {
      const response = await fetch(`http://localhost:5001/api/doctor/save-bill`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          patientId: searchPatientId,
          doctorId: user.userId,
          amount: billAmount,
          treatment: selectedTreatment,
        }),
      });
      if (response.ok) {
        console.log("Bill saved successfully");
        setBillAmount("");
        setSelectedTreatment("");
      } else {
        console.error("Failed to save bill");
      }
    } catch (error) {
      console.error("Error saving bill:", error);
    }
  };

  // ฟังก์ชันพิมพ์รายงาน
  const handlePrint = () => {
    window.print();
  };

  // ฟังก์ชันดาวน์โหลด PDF
  const handleDownloadPDF = () => {
    const element = document.getElementById("income-report");
    const opt = {
      margin: 1,
      filename: `รายงานยอดรายได้_${user.fullName}_${new Date().toLocaleDateString()}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
    };
    html2pdf().from(element).set(opt).save();
  };

  return (
    <div className="container mx-auto p-4 bg-gradient-to-r from-indigo-50 to-blue-50 min-h-screen">
      <nav className="bg-white shadow-md rounded-lg p-4 mb-6 flex justify-between items-center">
        <h2 className="text-3xl font-bold text-blue-600">Doctor Dashboard</h2>
        <button
          onClick={() => setShowReport(!showReport)}
          className="bg-purple-500 text-white px-4 py-2 rounded hover:bg-purple-600"
        >
          {showReport ? "ซ่อน Report" : "แสดง Report"}
        </button>
      </nav>

      {!showReport && (
        <>
          <div className="bg-white shadow-md rounded-lg p-6 mb-6">
            <p className="text-lg mb-2">ชื่อ-นามสกุลหมอ: {user.fullName}</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div className="bg-gray-100 p-4 rounded">
                <p className="text-xl font-bold">ยอดทั้งหมด</p>
                <p className="text-2xl">{patients.total}</p>
              </div>
              <div className="bg-green-100 p-4 rounded">
                <p className="text-xl font-bold">มาแล้ว</p>
                <p className="text-2xl">{patients.arrived}</p>
              </div>
              <div className="bg-red-100 p-4 rounded">
                <p className="text-xl font-bold">ยังไม่มา</p>
                <p className="text-2xl">{patients.notArrived}</p>
              </div>
            </div>
            
          </div>

          {/* รายงานสรุปยอดรายได้ (ย้ายไป Report) */}
          <div id="income-report" className="bg-white shadow-md rounded-lg p-6 mb-6">
            <h3 className="text-2xl font-bold mb-4 text-blue-600">รายงานสรุปยอดรายได้ของหมอ</h3>
            <div className="flex space-x-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">จากวันที่:</label>
                <DatePicker
                  selected={startDate}
                  onChange={(date) => setStartDate(date)}
                  dateFormat="yyyy-MM-dd"
                  className="border p-2 rounded"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">ถึงวันที่:</label>
                <DatePicker
                  selected={endDate}
                  onChange={(date) => setEndDate(date)}
                  dateFormat="yyyy-MM-dd"
                  className="border p-2 rounded"
                />
              </div>
              <button
                onClick={() => {
                  setStartDate(startDate);
                  setEndDate(endDate);
                }}
                className="mt-6 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                ค้นหา
              </button>
            </div>
            <table className="report-table w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border p-2">รหัสประจำตัวคนไข้</th>
                  <th className="border p-2">หัตถการที่ทำ</th>
                  <th className="border p-2">ค่าใช้จ่าย (บาท)</th>
                </tr>
              </thead>
              <tbody>
                {incomeSummary.map((item, index) => (
                  <tr key={index} className="border">
                    <td className="border p-2">{item.patientUserId || "N/A"}</td>
                    <td className="border p-2">{item.treatmentName || "N/A"}</td>
                    <td className="border p-2">{item.amount || 0} บาท</td>
                  </tr>
                ))}
                {incomeSummary.length > 0 && (
                  <tr className="total-row border">
                    <td colSpan="2" className="border p-2 font-bold">รวมทั้งสิ้น</td>
                    <td className="border p-2 font-bold">
                      {incomeSummary.reduce((sum, item) => sum + (item.amount || 0), 0)} บาท
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="text-center mt-4">
              <button
                onClick={handlePrint}
                className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 mr-2"
              >
                พิมพ์รายงาน
              </button>
              <button
                onClick={handleDownloadPDF}
                className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600"
              >
                ดาวน์โหลด PDF
              </button>
            </div>
          </div>

          {/* เพิ่มประวัติการรักษา */}
          <div className="bg-white shadow-md rounded-lg p-6 mb-6">
            <h3 className="text-2xl font-bold mb-4 text-blue-600">เพิ่มประวัติการรักษา</h3>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700">ค้นหาชื่อหรือไอดีคนไข้:</label>
              <input
                type="text"
                value={searchPatientId}
                onChange={(e) => setSearchPatientId(e.target.value)}
                placeholder="พิมพ์ชื่อหรือไอดี..."
                className="border p-2 w-full rounded mb-2"
              />
            </div>
            <button
              onClick={handleAddTreatment}
              className="bg-green-500 text-white p-2 rounded hover:bg-green-600 mr-2"
            >
              เพิ่มประวัติ
            </button>
          </div>

          {/* กรอกค่าใช้จ่าย (วางบิล) */}
          <div className="bg-white shadow-md rounded-lg p-6 mb-6">
            <h3 className="text-2xl font-bold mb-4 text-blue-600">กรอกค่าใช้จ่าย (วางบิล)</h3>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700">ค้นหาชื่อหรือไอดีคนไข้:</label>
              <input
                type="text"
                value={searchPatientId}
                onChange={(e) => setSearchPatientId(e.target.value)}
                placeholder="พิมพ์ชื่อหรือไอดี..."
                className="border p-2 w-full rounded mb-2"
              />
              {/* Dropdown สำหรับเลือกหัตถการ */}
              <label className="block text-sm font-medium text-gray-700 mt-2">เลือกหัตถการ:</label>
              <select
                value={selectedTreatment || ""}
                onChange={(e) => setSelectedTreatment(e.target.value)}
                className="border p-2 w-full rounded mb-2"
              >
                <option value="" disabled>เลือกหัตถการ</option>
                <option value="ขูดหินปูน">ขูดหินปูน</option>
                <option value="อุดฟัน">อุดฟัน</option>
                <option value="ถอนฟัน">ถอนฟัน</option>
                <option value="ผ่าฟันคุด">ผ่าฟันคุด</option>
                <option value="ปรับเครื่องมือ">ปรับเครื่องมือ</option>
                <option value="X-ray">X-ray</option>
              </select>
              <label className="block text-sm font-medium text-gray-700 mt-2">ค่ารักษา (บาท):</label>
              <input
                type="number"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                placeholder="ป้อนค่ารักษา..."
                className="border p-2 w-full rounded mb-2"
              />
            </div>
            <div className="flex space-x-2 mb-4">
              <button
                onClick={handleEditBill}
                className="bg-yellow-500 text-white p-2 rounded hover:bg-yellow-600"
              >
                แก้ไขใบเสร็จ
              </button>
              <button
                onClick={handleSaveBill}
                className="bg-green-500 text-white p-2 rounded hover:bg-green-600"
                disabled={!billAmount || !searchPatientId || !selectedTreatment}
              >
                บันทึก
              </button>
            </div>
          </div>

          {/* ตารางนัดหมาย (ย้ายไป Report) */}
          <div className="bg-white shadow-md rounded-lg p-6 mb-6">
            <h3 className="text-2xl font-bold mb-4 text-blue-600">ตารางนัดหมาย</h3>
            <div className="flex space-x-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">วันที่เริ่มต้น:</label>
                <DatePicker
                  selected={appointmentStartDate}
                  onChange={(date) => setAppointmentStartDate(date)}
                  dateFormat="yyyy-MM-dd"
                  className="border p-2 rounded"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">วันที่สิ้นสุด:</label>
                <DatePicker
                  selected={appointmentEndDate}
                  onChange={(date) => setAppointmentEndDate(date)}
                  dateFormat="yyyy-MM-dd"
                  className="border p-2 rounded"
                />
              </div>
            </div>
            <table className="report-table w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border p-2">รหัสประจำตัวคนไข้</th>
                  <th className="border p-2">วันที่นัดหมาย</th>
                  <th className="border p-2">สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appointment, index) => (
                  <tr key={index} className="border">
                    <td className="border p-2">{appointment.patientUserId || "N/A"}</td>
                    <td className="border p-2">{appointment.dateTime || "N/A"}</td>
                    <td className="border p-2">{appointment.status || "N/A"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showReport && (
        <Report
          userRole="doctor"
          userId={user.userId}
          reportType={showReport ? "summary" : "appointment"} // สลับระหว่าง summary และ appointment
        />
      )}
    </div>
  );
}

export default DoctorDashboard;