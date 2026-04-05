"use client";

import { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import * as XLSX from 'xlsx';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeMenu, setActiveMenu] = useState('dashboard'); 

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedQuarter, setSelectedQuarter] = useState('All'); 
  const [selectedAffiliation, setSelectedAffiliation] = useState('All'); 
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date(2025, 9, 1)); 

  // ชุดสีสำหรับกราฟบนพื้นหลังสีดำ (ปรับให้สว่างขึ้นเล็กน้อย)
  const COLORS = ['#FF8A00', '#FFC700', '#4CAF50', '#2196F3', '#E040FB', '#FF5252', '#00E5FF'];
  const API_URL = 'https://script.google.com/macros/s/AKfycbxU3hEbfTxgese0h0eKnQHOkspY5KFGVe5FCTXzkvbUPX1Zwx70XnDpblSGMcu_zuEu/exec'; // <--- ใส่ลิงก์ Web App ของคุณตรงนี้

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(`${API_URL}?t=${new Date().getTime()}`, { cache: 'no-store' });
        const result = await response.json();
        setData(result);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching data:', error);
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0f172a]">
        <div className="px-6 py-4 bg-white/10 backdrop-blur-lg border border-white/20 rounded-2xl shadow-xl">
          <h1 className="text-xl md:text-2xl font-bold text-white animate-pulse">กำลังจัดเตรียมข้อมูล...</h1>
        </div>
      </div>
    );
  }

  const overview = data?.overview || [];
  const totalBudget = overview[2]?.[2] || 0; 
  const totalUsed = overview[2]?.[3] || 0;
  const totalRemain = overview[2]?.[4] || 0;

  const allProjectsRaw = data?.projects?.slice(2) || []; 
  const allProjects = allProjectsRaw.filter(row => {
    const isHeaderRow = row[6] === 'งบประมาณที่ได้รับ' || row[6] === 'ได้รับ';
    const isEmptyRow = !row[1] || row[1] === '-';
    return !isHeaderRow && !isEmptyRow;
  });
  
  const uniqueAffiliations = [...new Set(allProjects.map(item => item[3]).filter(Boolean))];
  const uniqueDepartments = [...new Set(allProjects.map(item => item[2]).filter(Boolean))];

  let budgetByType = { 'กิจกรรมนักศึกษา': 0, 'ทำนุบำรุงศิลปวัฒนธรรม': 0, 'งบนอกแผน': 0 };
  let budgetByAffiliation = {};

  allProjects.forEach(row => {
    const typeCode = String(row[4]).trim();
    const affiliation = String(row[3] || 'ไม่ระบุ').trim();
    const allocatedBudget = Number(row[6]) || 0; 

    if (typeCode === '1') budgetByType['กิจกรรมนักศึกษา'] += allocatedBudget;
    else if (typeCode === '2') budgetByType['ทำนุบำรุงศิลปวัฒนธรรม'] += allocatedBudget;
    else if (typeCode === '0') budgetByType['งบนอกแผน'] += allocatedBudget;

    if (!budgetByAffiliation[affiliation]) budgetByAffiliation[affiliation] = 0;
    budgetByAffiliation[affiliation] += allocatedBudget;
  });

  const chartTypeData = Object.keys(budgetByType).map(key => ({ name: key, value: budgetByType[key] })).filter(item => item.value > 0);
  const chartAffiliationData = Object.keys(budgetByAffiliation).map(key => ({ name: key, value: budgetByAffiliation[key] })).filter(item => item.value > 0).sort((a, b) => b.value - a.value); 

  const getQuarter = (dateStr) => {
    if (!dateStr) return null;
    if (/ต\.ค\.|พ\.ย\.|ธ\.ค\.|Oct|Nov|Dec/i.test(dateStr)) return 'Q1';
    if (/ม\.ค\.|ก\.พ\.|มี\.ค\.|Jan|Feb|Mar/i.test(dateStr)) return 'Q2';
    if (/เม\.ย\.|พ\.ค\.|มิ\.ย\.|Apr|May|Jun/i.test(dateStr)) return 'Q3';
    if (/ก\.ค\.|ส\.ค\.|ก\.ย\.|Jul|Aug|Sep/i.test(dateStr)) return 'Q4';
    return null;
  };

  const filteredProjects = allProjects.filter(row => {
    const projectName = row[1] || '';
    const department = row[2] || '';
    const affiliation = row[3] || '';
    const status = row[9] || 'รอพิจารณา'; 
    const eventMonth = row[10] || ''; 
    const quarter = getQuarter(eventMonth);

    const matchSearch = projectName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchAffiliation = selectedAffiliation === 'All' || affiliation === selectedAffiliation;
    const matchDept = selectedDept === 'All' || department === selectedDept;
    const matchStatus = selectedStatus === 'All' || status === selectedStatus;
    const matchQuarter = selectedQuarter === 'All' || quarter === selectedQuarter;

    return matchSearch && matchAffiliation && matchDept && matchStatus && matchQuarter;
  });

  const allGantt = data?.gantt?.slice(5) || [];
  const parseEventDates = (str, eventDetails) => {
    if (!str) return [];
    let text = String(str).trim();
    let events = [];

    const rangeMatch = text.match(/(\d{1,2})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (rangeMatch) {
      const startDay = parseInt(rangeMatch[1], 10);
      const endDay = parseInt(rangeMatch[2], 10);
      const month = parseInt(rangeMatch[3], 10) - 1;
      const year = parseInt(rangeMatch[4], 10) - 543;
      for (let d = startDay; d <= endDay; d++) { events.push({ date: new Date(year, month, d), isSpecific: true, details: eventDetails }); }
      return events;
    }

    const singleMatch = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (singleMatch) {
      const day = parseInt(singleMatch[1], 10);
      const month = parseInt(singleMatch[2], 10) - 1;
      const year = parseInt(singleMatch[3], 10) - 543;
      events.push({ date: new Date(year, month, day), isSpecific: true, details: eventDetails });
      return events;
    }

    const monthNames = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
    for (let i = 0; i < monthNames.length; i++) {
      if (text.includes(monthNames[i])) {
        const yearMatch = text.match(/25\d{2}/);
        if (yearMatch) {
          const year = parseInt(yearMatch[0], 10) - 543;
          events.push({ date: new Date(year, i, 1), isSpecific: false, originalStr: text, details: eventDetails });
          return events;
        }
      }
    }
    return [];
  };

  const parsedEvents = [];
  allGantt.forEach(row => {
    const dateStr = row[5];
    if (dateStr && String(dateStr).trim() !== '' && dateStr !== 'False' && dateStr !== 'ยังไม่ระบุ') {
      const parsed = parseEventDates(dateStr, { name: row[1], dept: row[2], status: row[9] });
      parsedEvents.push(...parsed);
    }
  });

  const currentMonth = currentCalendarDate.getMonth();
  const currentYear = currentCalendarDate.getFullYear();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay(); 
  
  const calendarGrid = [];
  for (let i = 0; i < firstDayOfMonth; i++) calendarGrid.push(null);
  for (let i = 1; i <= daysInMonth; i++) calendarGrid.push(i);

  const THAI_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  const THAI_DAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

  const nextMonth = () => setCurrentCalendarDate(new Date(currentYear, currentMonth + 1, 1));
  const prevMonth = () => setCurrentCalendarDate(new Date(currentYear, currentMonth - 1, 1));
  const goToToday = () => setCurrentCalendarDate(new Date());

  const exportToExcel = () => {
    const exportData = filteredProjects.map((row, index) => ({
      'ลำดับ': row[0] || index + 1,
      'ชื่อโครงการ': row[1] || '-',
      'ฝ่ายงาน': row[3] || '-',
      'หน่วยงาน': row[2] || '-',
      'ไตรมาส': getQuarter(row[10]) || 'ไม่ได้ระบุ',
      'งบที่ได้รับ': row[6] || 0,
      'งบที่ใช้ไป': row[7] || 0,
      'คงเหลือ': row[8] || 0,
      'สถานะ': row[9] || 'รอพิจารณา'
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    const sheetName = selectedQuarter === 'All' ? 'โครงการทั้งหมด' : `สถิติ_${selectedQuarter}`;
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    const fileName = `รายงานงบประมาณ_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  return (
    // เปลี่ยนพื้นหลังเป็นโทนเข้ม (Dark Gradient)
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e1b4b] to-[#020617] p-4 md:p-8 text-gray-200 selection:bg-orange-500 selection:text-white">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-6 relative">
        
        {/* Header และ 3 เมนู */}
        <header className="mb-4 md:mb-6 border-b border-white/10 pb-4">
          <h1 className="text-2xl md:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-yellow-300 leading-tight">
            ระบบติดตามงบประมาณกิจกรรมนักศึกษา
          </h1>
          <p className="text-sm md:text-base text-gray-400 mt-1 mb-6">มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี (KMUTT)</p>
          
          <div className="flex gap-2 md:gap-4 overflow-x-auto whitespace-nowrap pb-1 no-scrollbar">
            {/* สไตล์ปุ่มเมนูแบบ Glass */}
            <button onClick={() => setActiveMenu('dashboard')} className={`px-4 md:px-6 py-2 md:py-2.5 rounded-t-lg font-bold text-xs md:text-sm transition-all duration-300 border-b-4 ${activeMenu === 'dashboard' ? 'border-orange-500 text-orange-400 bg-white/10 backdrop-blur-md' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'}`}>
              📊 ภาพรวมงบประมาณ
            </button>
            <button onClick={() => setActiveMenu('calendar')} className={`px-4 md:px-6 py-2 md:py-2.5 rounded-t-lg font-bold text-xs md:text-sm transition-all duration-300 border-b-4 ${activeMenu === 'calendar' ? 'border-orange-500 text-orange-400 bg-white/10 backdrop-blur-md' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'}`}>
              📅 ปฏิทินกิจกรรม
            </button>
            <button onClick={() => setActiveMenu('projects')} className={`px-4 md:px-6 py-2 md:py-2.5 rounded-t-lg font-bold text-xs md:text-sm transition-all duration-300 border-b-4 ${activeMenu === 'projects' ? 'border-orange-500 text-orange-400 bg-white/10 backdrop-blur-md' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'}`}>
              📋 รายละเอียดโครงการ
            </button>
          </div>
        </header>

        {/* =========================================================================
            MENU 1: DASHBOARD
           ========================================================================= */}
        {activeMenu === 'dashboard' && (
          <div className="space-y-4 md:space-y-6 animate-fadeIn">
            {/* Cards แบบกระจก */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
              <div className="bg-white/5 backdrop-blur-xl p-5 md:p-6 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] border border-white/10 border-l-4 border-l-blue-400 flex flex-col justify-center">
                <h3 className="text-xs md:text-sm font-light text-gray-300 tracking-wide">งบประมาณรวมทั้งหมด</h3>
                <p className="text-2xl md:text-3xl font-bold mt-2 text-blue-300 tabular-nums">฿ {totalBudget.toLocaleString()}</p>
              </div>
              <div className="bg-white/5 backdrop-blur-xl p-5 md:p-6 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] border border-white/10 border-l-4 border-l-orange-400 flex flex-col justify-center">
                <h3 className="text-xs md:text-sm font-light text-gray-300 tracking-wide">ใช้ไปแล้ว</h3>
                <p className="text-2xl md:text-3xl font-bold mt-2 text-orange-400 tabular-nums">฿ {totalUsed.toLocaleString()}</p>
              </div>
              <div className="bg-white/5 backdrop-blur-xl p-5 md:p-6 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] border border-white/10 border-l-4 border-l-green-400 sm:col-span-2 md:col-span-1 flex flex-col justify-center">
                <h3 className="text-xs md:text-sm font-light text-gray-300 tracking-wide">คงเหลือ</h3>
                <p className="text-2xl md:text-3xl font-bold mt-2 text-green-400 tabular-nums">฿ {totalRemain.toLocaleString()}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <div className="bg-white/5 backdrop-blur-xl p-5 md:p-6 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] border border-white/10 flex flex-col">
                <h3 className="text-base md:text-lg font-bold mb-4 text-white">สัดส่วนการจัดสรรงบ (ตามประเภท)</h3>
                <div className="flex-1 min-h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartTypeData} innerRadius={60} outerRadius={85} paddingAngle={4} dataKey="value" stroke="rgba(255,255,255,0.1)">
                        {chartTypeData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', borderColor: 'rgba(255,255,255,0.1)', color: 'white', borderRadius: '8px' }} formatter={(value) => `฿ ${value.toLocaleString()}`} />
                      <Legend verticalAlign="bottom" height={45} wrapperStyle={{ fontSize: '13px', paddingTop: '15px', color: '#e5e7eb' }}/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white/5 backdrop-blur-xl p-5 md:p-6 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] border border-white/10 flex flex-col">
                <h3 className="text-base md:text-lg font-bold mb-4 text-white">สัดส่วนการจัดสรรงบ (ตามฝ่ายงาน)</h3>
                <div className="flex-1 min-h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartAffiliationData} innerRadius={60} outerRadius={85} paddingAngle={4} dataKey="value" stroke="rgba(255,255,255,0.1)">
                        {chartAffiliationData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[(index + 2) % COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', borderColor: 'rgba(255,255,255,0.1)', color: 'white', borderRadius: '8px' }} formatter={(value) => `฿ ${value.toLocaleString()}`} />
                      <Legend verticalAlign="bottom" height={45} wrapperStyle={{ fontSize: '13px', paddingTop: '15px', color: '#e5e7eb' }}/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            MENU 2: CALENDAR 
           ========================================================================= */}
        {activeMenu === 'calendar' && (
          <div className="bg-white/5 backdrop-blur-xl p-4 md:p-6 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] border border-white/10 animate-fadeIn flex flex-col">
            <div className="flex flex-col md:flex-row items-center justify-between mb-4 md:mb-6 pb-4 border-b border-white/10 gap-4">
              <h3 className="text-xl md:text-2xl font-bold self-start md:self-auto text-white">📅 ปฏิทินกิจกรรม</h3>
              <div className="flex items-center gap-2 md:gap-4 w-full md:w-auto justify-between md:justify-end">
                <button onClick={prevMonth} className="p-2 bg-white/5 text-white rounded-full hover:bg-white/20 transition border border-white/10">
                  <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path></svg>
                </button>
                <div className="text-lg md:text-xl font-bold text-orange-400 w-32 md:w-48 text-center drop-shadow-md">
                  {THAI_MONTHS[currentMonth]} {currentYear + 543}
                </div>
                <button onClick={nextMonth} className="p-2 bg-white/5 text-white rounded-full hover:bg-white/20 transition border border-white/10">
                  <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                </button>
                <button onClick={goToToday} className="hidden md:block px-4 py-2 bg-white/5 text-white border border-white/10 text-sm font-bold rounded-lg hover:bg-white/20 transition ml-2">
                  เดือนปัจจุบัน
                </button>
              </div>
            </div>
            
            <div className="flex-1 bg-black/20 border border-white/10 rounded-xl overflow-x-auto flex flex-col min-w-full backdrop-blur-md">
              <div className="min-w-[600px] md:min-w-full">
                <div className="grid grid-cols-7 bg-white/5 border-b border-white/10">
                  {THAI_DAYS.map((day, idx) => (
                    <div key={idx} className={`py-2 md:py-3 text-center text-xs md:text-sm font-bold ${idx === 0 || idx === 6 ? 'text-red-400' : 'text-gray-300'}`}>
                      {day}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 auto-rows-[minmax(80px,_1fr)] md:auto-rows-[minmax(120px,_1fr)] gap-[1px] bg-white/10">
                  {calendarGrid.map((day, idx) => {
                    const dayEvents = day ? parsedEvents.filter(ev => 
                      ev.isSpecific && ev.date.getDate() === day && ev.date.getMonth() === currentMonth && ev.date.getFullYear() === currentYear
                    ) : [];

                    return (
                      <div key={idx} className={`bg-[#1e293b]/80 backdrop-blur-sm p-1 md:p-2 overflow-y-auto ${!day ? 'bg-transparent' : ''}`}>
                        {day && (
                          <>
                            <div className={`text-right text-xs md:text-sm mb-1 font-bold ${[0, 7, 14, 21, 28, 35].includes(idx) || [6, 13, 20, 27, 34].includes(idx) ? 'text-red-400' : 'text-gray-400'}`}>
                              {day}
                            </div>
                            <div className="flex flex-col gap-1">
                              {dayEvents.map((ev, i) => (
                                <div key={i} className="bg-orange-500/20 text-orange-300 text-[10px] md:text-xs p-1 md:p-1.5 rounded border border-orange-500/30 truncate cursor-pointer hover:bg-orange-500/40 transition backdrop-blur-md" title={`${ev.details.name}\n${ev.details.dept}`}>
                                  <span className="font-bold">{ev.details.name}</span>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {parsedEvents.filter(ev => !ev.isSpecific && ev.date.getMonth() === currentMonth && ev.date.getFullYear() === currentYear).length > 0 && (
              <div className="mt-4 md:mt-6 border-t border-white/10 pt-4">
                <h4 className="text-xs md:text-sm font-bold text-gray-400 mb-2 md:mb-3 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                  กิจกรรมในเดือนนี้ (ที่ยังไม่ระบุวันที่จัดงาน)
                </h4>
                <div className="flex flex-wrap gap-2">
                  {parsedEvents.filter(ev => !ev.isSpecific && ev.date.getMonth() === currentMonth && ev.date.getFullYear() === currentYear).map((ev, i) => (
                    <div key={i} className="bg-white/5 border border-white/10 px-2 md:px-3 py-1 md:py-1.5 rounded-lg text-[10px] md:text-xs flex flex-col backdrop-blur-sm">
                      <span className="font-bold text-gray-200">{ev.details.name}</span>
                      <span className="text-gray-400">{ev.details.dept} ({ev.originalStr})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            MENU 3: PROJECTS LIST 
           ========================================================================= */}
        {activeMenu === 'projects' && (
          <div className="bg-white/5 backdrop-blur-xl p-4 md:p-6 rounded-2xl shadow-[0_8px_32px_0_rgba(0,0,0,0.3)] border border-white/10 flex flex-col animate-fadeIn min-h-[600px]">
            
            <h3 className="text-xl font-bold text-white mb-4">📋 รายละเอียดโครงการทั้งหมด</h3>

            <div className="flex gap-2 overflow-x-auto pb-4 mb-4 border-b border-white/10 no-scrollbar">
              <button onClick={() => setSelectedAffiliation('All')} className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors border ${selectedAffiliation === 'All' ? 'bg-orange-500/80 text-white border-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.4)]' : 'bg-black/20 text-gray-300 border-white/10 hover:bg-white/10'}`}>
                ทั้งหมด
              </button>
              {uniqueAffiliations.map((aff, i) => (
                <button key={i} onClick={() => setSelectedAffiliation(aff)} className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-colors border ${selectedAffiliation === aff ? 'bg-orange-500/80 text-white border-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.4)]' : 'bg-black/20 text-gray-300 border-white/10 hover:bg-white/10'}`}>
                  {aff}
                </button>
              ))}
            </div>
            
            <div className="grid grid-cols-2 md:flex md:flex-wrap gap-2 w-full mb-4">
              {/* สไตล์ช่องกรอกข้อมูลแบบกระจก */}
              <input type="text" placeholder="ค้นหาชื่อโครงการ..." className="col-span-2 md:col-span-1 px-3 py-2 bg-black/20 border border-white/20 rounded-lg text-sm text-white placeholder-gray-400 w-full md:w-auto flex-1 outline-none focus:ring-2 focus:ring-orange-500 backdrop-blur-sm" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
              
              <select className="px-3 py-2 bg-black/20 border border-white/20 rounded-lg text-sm text-gray-300 outline-none focus:ring-2 focus:ring-orange-500 backdrop-blur-sm [&>option]:bg-gray-800" value={selectedQuarter} onChange={(e) => setSelectedQuarter(e.target.value)}>
                <option value="All">ทุกไตรมาส</option>
                <option value="Q1">Q1 (ต.ค.-ธ.ค.)</option>
                <option value="Q2">Q2 (ม.ค.-มี.ค.)</option>
                <option value="Q3">Q3 (เม.ย.-มิ.ย.)</option>
                <option value="Q4">Q4 (ก.ค.-ก.ย.)</option>
              </select>

              <select className="px-3 py-2 bg-black/20 border border-white/20 rounded-lg text-sm text-gray-300 outline-none focus:ring-2 focus:ring-orange-500 backdrop-blur-sm [&>option]:bg-gray-800" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
                <option value="All">ทุกหน่วยงาน</option>
                {uniqueDepartments.map((dept, i) => <option key={i} value={dept}>{dept}</option>)}
              </select>

              <select className="px-3 py-2 bg-black/20 border border-white/20 rounded-lg text-sm text-gray-300 outline-none focus:ring-2 focus:ring-orange-500 backdrop-blur-sm [&>option]:bg-gray-800" value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
                <option value="All">ทุกสถานะ</option>
                <option value="อนุมัติ">อนุมัติ</option>
                <option value="รอพิจารณา">รอพิจารณา</option>
                <option value="ยกเลิก">ยกเลิก</option>
              </select>

              <button onClick={exportToExcel} className="col-span-2 md:col-span-1 justify-center bg-green-500/20 hover:bg-green-500/40 text-green-300 border border-green-500/50 px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-1 backdrop-blur-sm">
                Export Excel
              </button>
            </div>

            <div className="overflow-x-auto overflow-y-auto border border-white/10 rounded-xl flex-1 max-h-[600px] bg-black/20 backdrop-blur-md">
              <table className="w-full text-left border-collapse min-w-[1000px]">
                <thead className="sticky top-0 bg-[#0f172a]/95 backdrop-blur-xl shadow-sm z-10 border-b border-white/10">
                  <tr>
                    <th className="p-3 md:p-4 text-sm font-bold text-gray-300 border-b border-white/10 whitespace-nowrap w-[30%]">ชื่อโครงการ</th>
                    <th className="p-3 md:p-4 text-sm font-bold text-gray-300 border-b border-white/10 whitespace-nowrap">หน่วยงาน</th>
                    <th className="p-3 md:p-4 text-sm font-bold text-gray-300 border-b border-white/10 whitespace-nowrap text-right">ได้รับ (฿)</th>
                    <th className="p-3 md:p-4 text-sm font-bold text-gray-300 border-b border-white/10 whitespace-nowrap text-right">ใช้ไป (฿)</th>
                    <th className="p-3 md:p-4 text-sm font-bold text-gray-300 border-b border-white/10 whitespace-nowrap text-right">คงเหลือ (฿)</th>
                    <th className="p-3 md:p-4 text-sm font-bold text-gray-300 border-b border-white/10 whitespace-nowrap text-center">สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.length > 0 ? (
                    filteredProjects.map((row, index) => {
                      return (
                        <tr key={index} className="hover:bg-white/5 transition border-b border-white/5 last:border-0">
                          <td className="p-3 md:p-4 text-sm align-middle">
                            <div className="line-clamp-2 font-semibold text-gray-100" title={row[1]}>{row[1] || '-'}</div>
                          </td>
                          <td className="p-3 md:p-4 text-sm text-gray-400 align-middle whitespace-nowrap">{row[2] || '-'}</td>
                          <td className="p-3 md:p-4 text-sm align-middle text-right text-gray-300 tabular-nums whitespace-nowrap">{row[6] ? row[6].toLocaleString() : '-'}</td>
                          <td className="p-3 md:p-4 text-sm align-middle text-right text-orange-400 font-medium tabular-nums whitespace-nowrap">{row[7] ? row[7].toLocaleString() : '-'}</td>
                          <td className="p-3 md:p-4 text-sm align-middle text-right text-green-400 font-bold tabular-nums whitespace-nowrap">{row[8] ? row[8].toLocaleString() : '-'}</td>
                          <td className="p-3 md:p-4 text-sm align-middle text-center whitespace-nowrap">
                            <span className={`px-3 py-1.5 rounded-full text-xs font-bold border backdrop-blur-md ${row[9] === 'อนุมัติ' ? 'bg-green-500/20 text-green-300 border-green-500/30' : row[9] === 'ยกเลิกการจัดโครงการ' ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30'}`}>
                              {row[9] || 'รอพิจารณา'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (<tr><td colSpan="6" className="p-8 text-center text-sm text-gray-500">ไม่พบข้อมูลที่ค้นหา</td></tr>)}
                </tbody>
              </table>
            </div>
            <div className="mt-3 text-sm text-gray-400 text-right font-light">
              แสดงผลทั้งหมด {filteredProjects.length} โครงการ
            </div>
          </div>
        )}

      </div>
    </div>
  );
}