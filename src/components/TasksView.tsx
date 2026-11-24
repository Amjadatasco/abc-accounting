import React, { useState } from 'react';
import { useAccounting } from '../context/AccountingContext';
import type { Task, TaskPriority, TaskStatus, TaskCategory, SubTask } from '../types/accounting';

export const TasksView: React.FC = () => {
  const { tasks, addTask, updateTask, deleteTask, clearAllTasks, toggleTaskStatus, toggleSubTask, contacts } = useAccounting();

  // View Mode: 'kanban' or 'list'
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');

  // Filters
  const [selectedEmployee, setSelectedEmployee] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [category, setCategory] = useState<TaskCategory>('workshop');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('pending');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueTime, setDueTime] = useState('17:00');
  const [relatedClient, setRelatedClient] = useState('');
  const [relatedOrder, setRelatedOrder] = useState('');
  const [notes, setNotes] = useState('');
  const [subtasks, setSubtasks] = useState<SubTask[]>([]);
  const [newSubtaskText, setNewSubtaskText] = useState('');

  // Default Employee Presets
  const defaultEmployees = [
    'أمجد (إدارة)',
    'نور (إدارة)',
    'المصمم (تصميم ومونتاج)',
    'فني ماكينات الطباعة (DTF/UV)',
    'فني المشغل والتجهيز والقص',
    'مسؤول المشتريات والتوريد',
    'سائق التوصيل والتركيبات الخارجية'
  ];

  // Extract all distinct employees currently in tasks
  const allEmployees = Array.from(new Set([
    ...defaultEmployees,
    ...tasks.map(t => t.assignedTo).filter(Boolean)
  ]));

  // Category Configuration
  const categoryConfig: Record<TaskCategory, { label: string; icon: string; bg: string; color: string; border: string }> = {
    design: { label: 'تصميم ومونتاج', icon: '🎨', bg: '#f3e8ff', color: '#7e22ce', border: '#d8b4fe' },
    print: { label: 'طباعة DTF / UV', icon: '🖨️', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' },
    workshop: { label: 'مشغل وتجهيز وقص', icon: '✂️', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
    purchasing: { label: 'مشتريات وتوريد', icon: '📦', bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
    accounting: { label: 'حسابات ومطابقات', icon: '💰', bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
    delivery: { label: 'توصيل وتركيب', icon: '🚚', bg: '#ffedd5', color: '#c2410c', border: '#fdba74' },
    followup: { label: 'متابعة زبائن', icon: '📞', bg: '#e0e7ff', color: '#4338ca', border: '#c7d2fe' },
    general: { label: 'عام وإداري', icon: '📌', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
  };

  // Priority Configuration
  const priorityConfig: Record<TaskPriority, { label: string; icon: string; bg: string; color: string; border: string }> = {
    urgent: { label: 'عاجل جداً', icon: '🔥', bg: '#fee2e2', color: '#dc2626', border: '#fca5a5' },
    high: { label: 'أولوية مرتفعة', icon: '🔴', bg: '#ffedd5', color: '#c2410c', border: '#fdba74' },
    medium: { label: 'أولوية متوسطة', icon: '🟡', bg: '#fef3c7', color: '#b45309', border: '#fde68a' },
    low: { label: 'أولوية عادية', icon: '🟢', bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0' },
  };

  // Status Configuration
  const statusConfig: Record<TaskStatus, { label: string; icon: string; bg: string; color: string; border: string }> = {
    pending: { label: 'قيد الانتظار (To Do)', icon: '⏳', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
    in_progress: { label: 'قيد التنفيذ والعمل', icon: '⚙️', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
    in_review: { label: 'المراجعة والاعتماد', icon: '🔍', bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff' },
    completed: { label: 'مكتملة ومُنجزة ✓', icon: '✅', bg: '#f0fdf4', color: '#15803d', border: '#86efac' },
    cancelled: { label: 'ملغاة', icon: '❌', bg: '#fef2f2', color: '#991b1b', border: '#fecaca' },
  };

  // KPI Computations
  const totalTasks = tasks.length;
  const activeTasks = tasks.filter(t => t.status !== 'completed' && t.status !== 'cancelled').length;
  const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
  const todayStr = new Date().toISOString().split('T')[0];
  const urgentOrDueTodayTasks = tasks.filter(t => 
    t.status !== 'completed' && t.status !== 'cancelled' && 
    (t.priority === 'urgent' || t.dueDate <= todayStr)
  ).length;
  const completedTasks = tasks.filter(t => t.status === 'completed').length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Filtered Tasks
  const filteredTasks = tasks.filter(t => {
    const matchesEmployee = selectedEmployee === 'all' || t.assignedTo === selectedEmployee;
    const matchesCategory = selectedCategory === 'all' || t.category === selectedCategory;
    const matchesPriority = selectedPriority === 'all' || t.priority === selectedPriority;
    const matchesStatus = selectedStatus === 'all' || t.status === selectedStatus;
    const matchesSearch = 
      t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.assignedTo && t.assignedTo.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.relatedClient && t.relatedClient.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.taskNumber && t.taskNumber.toLowerCase().includes(searchTerm.toLowerCase()));

    return matchesEmployee && matchesCategory && matchesPriority && matchesStatus && matchesSearch;
  });

  // Open Modal for New Task
  const handleOpenAddModal = (presetAssigned?: string, presetCategory?: TaskCategory) => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setAssignedTo(presetAssigned || allEmployees[0] || 'أمجد (إدارة)');
    setCategory(presetCategory || 'workshop');
    setPriority('medium');
    setStatus('pending');
    setDueDate(new Date().toISOString().split('T')[0]);
    setDueTime('17:00');
    setRelatedClient('');
    setRelatedOrder('');
    setNotes('');
    setSubtasks([]);
    setNewSubtaskText('');
    setIsModalOpen(true);
  };

  // Open Modal for Editing
  const handleOpenEditModal = (task: Task) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || '');
    setAssignedTo(task.assignedTo);
    setCategory(task.category);
    setPriority(task.priority);
    setStatus(task.status);
    setDueDate(task.dueDate);
    setDueTime(task.dueTime || '17:00');
    setRelatedClient(task.relatedClient || '');
    setRelatedOrder(task.relatedOrder || '');
    setNotes(task.notes || '');
    setSubtasks(task.subtasks || []);
    setNewSubtaskText('');
    setIsModalOpen(true);
  };

  // Subtasks in Form
  const handleAddSubtask = () => {
    const textTrimmed = newSubtaskText.trim();
    if (!textTrimmed) return;
    setSubtasks(prev => [
      ...prev,
      {
        id: `st_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        text: textTrimmed,
        completed: false
      }
    ]);
    setNewSubtaskText('');
  };

  const handleRemoveSubtask = (id: string) => {
    setSubtasks(prev => prev.filter(st => st.id !== id));
  };

  // Form Submit
  const handleSubmitTask = (e: React.FormEvent) => {
    e.preventDefault();
    const titleTrimmed = title.trim();
    if (!titleTrimmed) {
      alert('يرجى إدخال عنوان المهمة');
      return;
    }

    if (editingTask) {
      updateTask({
        ...editingTask,
        title: titleTrimmed,
        description: description.trim() || undefined,
        assignedTo: assignedTo.trim() || 'غير محدد',
        category,
        priority,
        status,
        dueDate,
        dueTime: dueTime.trim() || undefined,
        relatedClient: relatedClient.trim() || undefined,
        relatedOrder: relatedOrder.trim() || undefined,
        subtasks,
        notes: notes.trim() || undefined,
        completedAt: status === 'completed' ? (editingTask.completedAt || new Date().toISOString()) : undefined
      });
    } else {
      addTask({
        title: titleTrimmed,
        description: description.trim() || undefined,
        assignedTo: assignedTo.trim() || 'غير محدد',
        category,
        priority,
        status,
        dueDate,
        dueTime: dueTime.trim() || undefined,
        relatedClient: relatedClient.trim() || undefined,
        relatedOrder: relatedOrder.trim() || undefined,
        subtasks,
        notes: notes.trim() || undefined
      });
    }

    setIsModalOpen(false);
  };

  // Move task to next status
  const handleAdvanceStatus = (task: Task) => {
    const flow: Record<TaskStatus, TaskStatus> = {
      pending: 'in_progress',
      in_progress: 'in_review',
      in_review: 'completed',
      completed: 'pending',
      cancelled: 'pending'
    };
    toggleTaskStatus(task.id, flow[task.status]);
  };

  // Columns for Kanban
  const kanbanColumns: { status: TaskStatus; title: string; icon: string; headerColor: string; bg: string }[] = [
    { status: 'pending', title: 'قيد الانتظار (To Do)', icon: '⏳', headerColor: '#475569', bg: '#f8fafc' },
    { status: 'in_progress', title: 'قيد التنفيذ والعمل', icon: '⚙️', headerColor: '#2563eb', bg: '#eff6ff' },
    { status: 'in_review', title: 'المراجعة والاعتماد', icon: '🔍', headerColor: '#9333ea', bg: '#faf5ff' },
    { status: 'completed', title: 'مكتملة ومُنجزة ✓', icon: '✅', headerColor: '#16a34a', bg: '#f0fdf4' }
  ];

  return (
    <div>
      {/* Top Header */}
      <div className="top-header">
        <div className="page-title">
          <h2>📋 إدارة المهام وتكليف الموظفين (Tasks & Workflow)</h2>
          <p>تنظيم خطة العمل اليومية، تكليف الموظفين، ومتابعة تنفيذ طلبيات التصميم والطباعة والمشغل</p>
        </div>
        <div className="header-actions" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          {/* Switch View Mode */}
          <div style={{
            display: 'flex',
            backgroundColor: '#f1f5f9',
            padding: '3px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1'
          }}>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              style={{
                padding: '0.4rem 0.85rem',
                fontSize: '0.82rem',
                fontWeight: 800,
                borderRadius: '6px',
                border: 'none',
                backgroundColor: viewMode === 'kanban' ? 'white' : 'transparent',
                color: viewMode === 'kanban' ? '#1d4ed8' : '#64748b',
                boxShadow: viewMode === 'kanban' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                cursor: 'pointer'
              }}
            >
              📊 لوحة كانبان
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              style={{
                padding: '0.4rem 0.85rem',
                fontSize: '0.82rem',
                fontWeight: 800,
                borderRadius: '6px',
                border: 'none',
                backgroundColor: viewMode === 'list' ? 'white' : 'transparent',
                color: viewMode === 'list' ? '#1d4ed8' : '#64748b',
                boxShadow: viewMode === 'list' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                cursor: 'pointer'
              }}
            >
              📑 جدول وقائمة المهام
            </button>
          </div>

          {tasks.length > 0 && (
            <button 
              type="button" 
              className="btn btn-outline" 
              onClick={() => {
                if (confirm('هل أنت متأكد من مسح جميع المهام؟ لا يمكن التراجع عن هذا الإجراء.')) {
                  clearAllTasks();
                }
              }}
              style={{ fontWeight: 700, borderColor: '#fca5a5', color: '#dc2626', backgroundColor: '#fff5f5', fontSize: '0.82rem' }}
              title="مسح جميع المهام المعروضة"
            >
              🗑️ مسح جميع المهام
            </button>
          )}

          <button 
            className="btn btn-primary" 
            onClick={() => handleOpenAddModal()} 
            style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <span>+</span> إضافة مهمة جديدة
          </button>
        </div>
      </div>

      {/* Empty State Banner if no tasks exist */}
      {tasks.length === 0 && (
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '2px dashed #93c5fd',
          padding: '2.5rem 1.5rem',
          textAlign: 'center',
          marginBottom: '1.5rem',
          boxShadow: '0 4px 15px rgba(59, 130, 246, 0.05)'
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>✨</div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.4rem' }}>
            لوحة المهام جاهزة وفارغة لإضافة مهامك الحقيقية
          </h3>
          <p style={{ color: '#64748b', fontSize: '0.88rem', maxWidth: '520px', margin: '0 auto 1.35rem', lineHeight: 1.6 }}>
            تم حذف جميع مهام الأمثلة التجريبية بنجاح! يمكنك الآن بدء تكليف الموظفين، تنظيم طلبيات الورشة والمكتب، ومتابعة خطوات التنفيذ بدقة.
          </p>
          <button 
            type="button" 
            className="btn btn-primary" 
            onClick={() => handleOpenAddModal()}
            style={{ padding: '0.65rem 2rem', fontWeight: 800, fontSize: '0.95rem' }}
          >
            + إضافة أول مهمة عمل حقيقية الآن
          </button>
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <div className="stat-card" style={{ borderRight: '4px solid #3b82f6' }}>
          <div className="stat-header">
            <span className="stat-title">المهام النشطة للعمل</span>
            <span className="badge badge-blue">الخطة الحالية</span>
          </div>
          <div className="stat-value" style={{ color: '#2563eb' }}>
            {activeTasks} <span style={{ fontSize: '1rem', fontWeight: 600 }}>مهمة</span>
          </div>
          <div className="stat-footer">
            <span>من أصل <strong>{totalTasks}</strong> إجمالي المهام المسجلة</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #8b5cf6' }}>
          <div className="stat-header">
            <span className="stat-title">قيد التنفيذ بالمشغل</span>
            <span className="badge" style={{ backgroundColor: '#f3e8ff', color: '#7e22ce' }}>جاري العمل</span>
          </div>
          <div className="stat-value" style={{ color: '#7c3aed' }}>
            {inProgressTasks} <span style={{ fontSize: '1rem', fontWeight: 600 }}>مهمة</span>
          </div>
          <div className="stat-footer">
            <span>يتم العمل عليها الآن من قِبل الفريق</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #ef4444' }}>
          <div className="stat-header">
            <span className="stat-title">عاجلة أو تستحق اليوم</span>
            <span className={`badge ${urgentOrDueTodayTasks > 0 ? 'badge-red' : 'badge-green'}`}>
              {urgentOrDueTodayTasks > 0 ? 'تتطلب متابعة سريعة' : 'لا يوجد تأخير'}
            </span>
          </div>
          <div className="stat-value" style={{ color: urgentOrDueTodayTasks > 0 ? '#dc2626' : '#16a34a' }}>
            {urgentOrDueTodayTasks} <span style={{ fontSize: '1rem', fontWeight: 600 }}>مهمة</span>
          </div>
          <div className="stat-footer">
            <span>مهام ذات أولوية قصوى أو موعد تسليمها اليوم</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #10b981' }}>
          <div className="stat-header">
            <span className="stat-title">نسبة الإنجاز والمكتمل</span>
            <span className="badge badge-green">معدل النجاح</span>
          </div>
          <div className="stat-value" style={{ color: '#059669' }}>
            %{completionRate}
          </div>
          <div className="stat-footer">
            <span>تم إنجاز <strong>{completedTasks}</strong> مهمة بنجاح</span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="table-card" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center', flex: 1, minWidth: '280px' }}>
            {/* Search */}
            <div style={{ flex: 1, minWidth: '200px' }}>
              <input 
                type="text" 
                className="form-input" 
                placeholder="بحث بالعنوان، الموظف المكلف، العميل، أو الكود..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Employee Filter */}
            <select 
              className="form-select"
              style={{ width: 'auto', minWidth: '160px', fontWeight: 700 }}
              value={selectedEmployee}
              onChange={(e) => setSelectedEmployee(e.target.value)}
            >
              <option value="all">👥 جميع الموظفين المكلفين</option>
              {allEmployees.map(emp => (
                <option key={emp} value={emp}>👤 {emp}</option>
              ))}
            </select>

            {/* Category Filter */}
            <select 
              className="form-select"
              style={{ width: 'auto', minWidth: '150px' }}
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="all">🏷️ جميع الأقسام</option>
              {Object.entries(categoryConfig).map(([key, cfg]) => (
                <option key={key} value={key}>{cfg.icon} {cfg.label}</option>
              ))}
            </select>

            {/* Priority Filter */}
            <select 
              className="form-select"
              style={{ width: 'auto', minWidth: '130px' }}
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
            >
              <option value="all">⚡ كل الأولويات</option>
              <option value="urgent">🔥 عاجل جداً</option>
              <option value="high">🔴 أولوية مرتفعة</option>
              <option value="medium">🟡 أولوية متوسطة</option>
              <option value="low">🟢 أولوية عادية</option>
            </select>

            {/* Status Filter */}
            <select 
              className="form-select"
              style={{ width: 'auto', minWidth: '130px' }}
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">📌 جميع الحالات</option>
              <option value="pending">⏳ قيد الانتظار</option>
              <option value="in_progress">⚙️ قيد التنفيذ</option>
              <option value="in_review">🔍 بالمراجعة</option>
              <option value="completed">✅ مكتملة</option>
            </select>
          </div>

          {(selectedEmployee !== 'all' || selectedCategory !== 'all' || selectedPriority !== 'all' || selectedStatus !== 'all' || searchTerm) && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => {
                setSelectedEmployee('all');
                setSelectedCategory('all');
                setSelectedPriority('all');
                setSelectedStatus('all');
                setSearchTerm('');
              }}
              style={{ fontSize: '0.8rem', color: '#dc2626', borderColor: '#fca5a5' }}
            >
              ✕ إلغاء الفلاتر
            </button>
          )}

        </div>
      </div>

      {/* VIEW 1: KANBAN BOARD */}
      {viewMode === 'kanban' && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1.25rem',
          alignItems: 'start'
        }}>
          {kanbanColumns.map(col => {
            const colTasks = filteredTasks.filter(t => t.status === col.status);
            return (
              <div 
                key={col.status}
                style={{
                  backgroundColor: col.bg,
                  borderRadius: '12px',
                  border: '1.5px solid #cbd5e1',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                  minHeight: '450px'
                }}
              >
                {/* Column Header */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: '0.65rem',
                  borderBottom: `2px solid ${col.headerColor}`
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ fontSize: '1.15rem' }}>{col.icon}</span>
                    <h3 style={{ fontSize: '0.98rem', fontWeight: 900, color: col.headerColor, margin: 0 }}>
                      {col.title}
                    </h3>
                  </div>
                  <span style={{
                    padding: '2px 8px',
                    borderRadius: '999px',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    backgroundColor: 'white',
                    color: col.headerColor,
                    border: '1px solid #cbd5e1'
                  }}>
                    {colTasks.length}
                  </span>
                </div>

                {/* Column Tasks List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {colTasks.length === 0 ? (
                    <div style={{
                      padding: '2rem 1rem',
                      textAlign: 'center',
                      color: '#94a3b8',
                      fontSize: '0.85rem',
                      fontStyle: 'italic',
                      backgroundColor: 'rgba(255,255,255,0.6)',
                      borderRadius: '8px',
                      border: '1px dashed #cbd5e1'
                    }}>
                      لا توجد مهام في هذا العمود
                    </div>
                  ) : (
                    colTasks.map(task => {
                      const cat = categoryConfig[task.category] || categoryConfig.general;
                      const prio = priorityConfig[task.priority] || priorityConfig.medium;
                      const doneSubtasks = task.subtasks.filter(st => st.completed).length;
                      const totalSub = task.subtasks.length;
                      const isOverdue = task.status !== 'completed' && task.dueDate < todayStr;
                      const isDueToday = task.status !== 'completed' && task.dueDate === todayStr;

                      return (
                        <div
                          key={task.id}
                          style={{
                            backgroundColor: 'white',
                            borderRadius: '10px',
                            border: '1px solid #e2e8f0',
                            padding: '0.9rem',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.6rem',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          {/* Card Top: Code & Badges */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', fontFamily: 'monospace' }}>
                              {task.taskNumber}
                            </span>
                            <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                              {/* Category Pill */}
                              <span style={{
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                backgroundColor: cat.bg,
                                color: cat.color,
                                border: `1px solid ${cat.border}`
                              }}>
                                {cat.icon} {cat.label}
                              </span>

                              {/* Priority Pill */}
                              <span style={{
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                backgroundColor: prio.bg,
                                color: prio.color,
                                border: `1px solid ${prio.border}`
                              }}>
                                {prio.icon} {prio.label}
                              </span>
                            </div>
                          </div>

                          {/* Card Title */}
                          <div style={{
                            fontSize: '0.92rem',
                            fontWeight: 800,
                            color: '#0f172a',
                            lineHeight: '1.4',
                            textDecoration: task.status === 'completed' ? 'line-through' : 'none'
                          }}>
                            {task.title}
                          </div>

                          {/* Description (if any) */}
                          {task.description && (
                            <p style={{
                              margin: 0,
                              fontSize: '0.8rem',
                              color: '#64748b',
                              lineHeight: '1.4',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}>
                              {task.description}
                            </p>
                          )}

                          {/* Related Client / Order */}
                          {(task.relatedClient || task.relatedOrder) && (
                            <div style={{ fontSize: '0.75rem', color: '#1d4ed8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              <span>🔗</span>
                              <span>{task.relatedClient || ''} {task.relatedOrder ? `(${task.relatedOrder})` : ''}</span>
                            </div>
                          )}

                          {/* Subtasks Progress Bar & Checklist */}
                          {totalSub > 0 && (
                            <div style={{
                              padding: '0.5rem',
                              backgroundColor: '#f8fafc',
                              borderRadius: '6px',
                              border: '1px solid #e2e8f0',
                              fontSize: '0.78rem'
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem', fontWeight: 700, color: '#334155' }}>
                                <span>خطوات العمل:</span>
                                <span>{doneSubtasks} من {totalSub} ({Math.round((doneSubtasks / totalSub) * 100)}%)</span>
                              </div>
                              <div style={{ width: '100%', height: '5px', backgroundColor: '#e2e8f0', borderRadius: '3px', overflow: 'hidden', marginBottom: '0.4rem' }}>
                                <div style={{
                                  width: `${(doneSubtasks / totalSub) * 100}%`,
                                  height: '100%',
                                  backgroundColor: doneSubtasks === totalSub ? '#16a34a' : '#2563eb',
                                  transition: 'width 0.3s ease'
                                }} />
                              </div>
                              {/* Subtasks items */}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                {task.subtasks.map(st => (
                                  <label 
                                    key={st.id} 
                                    style={{ 
                                      display: 'flex', 
                                      alignItems: 'center', 
                                      gap: '0.35rem', 
                                      cursor: 'pointer', 
                                      textDecoration: st.completed ? 'line-through' : 'none',
                                      color: st.completed ? '#94a3b8' : '#334155'
                                    }}
                                  >
                                    <input 
                                      type="checkbox" 
                                      checked={st.completed}
                                      onChange={() => toggleSubTask(task.id, st.id)}
                                      style={{ cursor: 'pointer' }}
                                    />
                                    <span>{st.text}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Card Bottom: Assigned Employee & Due Date */}
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingTop: '0.5rem',
                            borderTop: '1px solid #f1f5f9',
                            fontSize: '0.78rem'
                          }}>
                            {/* Assigned Employee */}
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              fontWeight: 800,
                              color: '#334155'
                            }}>
                              <span>👤</span>
                              <span>{task.assignedTo}</span>
                            </div>

                            {/* Due Date */}
                            <div style={{
                              fontWeight: 700,
                              color: isOverdue ? '#dc2626' : isDueToday ? '#ea580c' : '#64748b',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}>
                              <span>{isOverdue ? '⚠️ متأخر:' : isDueToday ? '🚨 اليوم:' : '📅'}</span>
                              <span>{task.dueDate}</span>
                            </div>
                          </div>

                          {/* Quick Actions Footer */}
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingTop: '0.4rem',
                            borderTop: '1px dashed #f1f5f9'
                          }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => handleAdvanceStatus(task)}
                              style={{
                                padding: '0.25rem 0.6rem',
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                backgroundColor: task.status === 'completed' ? '#f1f5f9' : '#eff6ff',
                                color: task.status === 'completed' ? '#64748b' : '#1d4ed8',
                                border: '1px solid #bfdbfe'
                              }}
                              title="نقل للمرحلة التالية"
                            >
                              {task.status === 'pending' ? '▶ بدء التنفيذ' :
                               task.status === 'in_progress' ? '🔍 إرسال للمراجعة' :
                               task.status === 'in_review' ? '✓ اعتماد وإنجاز' : '↩ إعادة فتح'}
                            </button>

                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                onClick={() => handleOpenEditModal(task)}
                                style={{ padding: '0.2rem 0.45rem', fontSize: '0.75rem' }}
                                title="تعديل المهمة"
                              >
                                ✏️
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                onClick={() => {
                                  if (confirm(`هل أنت متأكد من حذف المهمة "${task.title}"؟`)) {
                                    deleteTask(task.id);
                                  }
                                }}
                                style={{ padding: '0.2rem 0.45rem', fontSize: '0.75rem', color: '#dc2626', borderColor: '#fca5a5' }}
                                title="حذف المهمة"
                              >
                                🗑️
                              </button>
                            </div>
                          </div>

                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add task quick button at bottom of column */}
                <button
                  type="button"
                  onClick={() => handleOpenAddModal(selectedEmployee !== 'all' ? selectedEmployee : undefined)}
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    border: '1px dashed #cbd5e1',
                    borderRadius: '8px',
                    backgroundColor: 'white',
                    color: '#64748b',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    marginTop: 'auto'
                  }}
                >
                  <span>+</span> إضافة مهمة هنا
                </button>

              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 2: LIST / TABLE VIEW */}
      {viewMode === 'list' && (
        <div className="table-card">
          <div className="table-header">
            <h3>قائمة وجدول المهام ({filteredTasks.length})</h3>
          </div>
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th style={{ width: '30px' }}>#</th>
                  <th>كود</th>
                  <th>عنوان المهمة والتفاصيل</th>
                  <th>المكلف بالإنجاز</th>
                  <th>القسم</th>
                  <th>الأولوية</th>
                  <th>تاريخ الاستحقاق</th>
                  <th>الخطوات</th>
                  <th style={{ textAlign: 'center' }}>الحالة</th>
                  <th style={{ textAlign: 'center' }}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((t, idx) => {
                  const cat = categoryConfig[t.category] || categoryConfig.general;
                  const prio = priorityConfig[t.priority] || priorityConfig.medium;
                  const stConfig = statusConfig[t.status] || statusConfig.pending;
                  const doneSub = t.subtasks.filter(st => st.completed).length;
                  const isOverdue = t.status !== 'completed' && t.dueDate < todayStr;

                  return (
                    <tr key={t.id} style={{ backgroundColor: t.status === 'completed' ? '#f0fdf4' : 'transparent' }}>
                      <td style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{idx + 1}</td>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.8rem' }}>{t.taskNumber}</td>
                      <td>
                        <div style={{ fontWeight: 800, color: '#0f172a', textDecoration: t.status === 'completed' ? 'line-through' : 'none' }}>
                          {t.title}
                        </div>
                        {t.description && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {t.description}
                          </div>
                        )}
                        {(t.relatedClient || t.relatedOrder) && (
                          <div style={{ fontSize: '0.72rem', color: '#2563eb', fontWeight: 700 }}>
                            🔗 {t.relatedClient} {t.relatedOrder ? `(${t.relatedOrder})` : ''}
                          </div>
                        )}
                      </td>
                      <td>
                        <span style={{ fontWeight: 800, color: '#1e3a8a' }}>👤 {t.assignedTo}</span>
                      </td>
                      <td>
                        <span style={{
                          padding: '2px 6px',
                          borderRadius: '4px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          backgroundColor: cat.bg,
                          color: cat.color,
                          border: `1px solid ${cat.border}`
                        }}>
                          {cat.icon} {cat.label}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          padding: '2px 6px',
                          borderRadius: '4px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          backgroundColor: prio.bg,
                          color: prio.color,
                          border: `1px solid ${prio.border}`
                        }}>
                          {prio.icon} {prio.label}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, color: isOverdue ? '#dc2626' : '#334155' }}>
                        {t.dueDate} {t.dueTime ? `(${t.dueTime})` : ''}
                        {isOverdue && <span style={{ display: 'block', fontSize: '0.7rem', color: '#dc2626' }}>⚠️ متأخر</span>}
                      </td>
                      <td style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                        {t.subtasks.length > 0 ? (
                          <span>{doneSub}/{t.subtasks.length}</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleAdvanceStatus(t)}
                          style={{
                            padding: '3px 8px',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            backgroundColor: stConfig.bg,
                            color: stConfig.color,
                            border: `1px solid ${stConfig.border}`,
                            cursor: 'pointer'
                          }}
                          title="اضغط للتغيير للحالة التالية"
                        >
                          {stConfig.icon} {stConfig.label}
                        </button>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '0.3rem', justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => handleOpenEditModal(t)}
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                          >
                            ✏️ تعديل
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => {
                              if (confirm(`هل أنت متأكد من حذف المهمة "${t.title}"؟`)) {
                                deleteTask(t.id);
                              }
                            }}
                            style={{ padding: '0.2rem 0.45rem', fontSize: '0.75rem', color: '#dc2626', borderColor: '#fca5a5' }}
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD / EDIT TASK MODAL */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content modal-lg" style={{ maxWidth: '750px', maxHeight: '92vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 900 }}>
                {editingTask ? `✏️ تعديل المهمة: ${editingTask.taskNumber}` : '📋 إضافة وتكليف مهمة عمل جديدة'}
              </h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSubmitTask}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                {/* Title */}
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 800 }}>عنوان المهمة الرئيسي *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    required 
                    placeholder="مثال: طباعة 100 كرتونة بلكسي لمحل الهدايا..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    autoFocus
                  />
                </div>

                {/* Description */}
                <div className="form-group">
                  <label className="form-label">تفاصيل المهمة وتعليمات التنفيذ</label>
                  <textarea 
                    className="form-textarea" 
                    rows={2}
                    placeholder="اكتب أي مواصفات أو تنبيهات دقيقة لضمان تنفيذها بشكل سليم..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                {/* Assignee & Category */}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 800 }}>👤 الموظف / الشخص المكلف بالإنجاز *</label>
                    <input 
                      type="text"
                      list="employees-list"
                      className="form-input"
                      required
                      placeholder="اختر أو اكتب اسم الموظف..."
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                    />
                    <datalist id="employees-list">
                      {allEmployees.map(emp => (
                        <option key={emp} value={emp} />
                      ))}
                    </datalist>
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 800 }}>🏷️ القسم / نوع العمل *</label>
                    <select 
                      className="form-select"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as TaskCategory)}
                    >
                      {Object.entries(categoryConfig).map(([key, cfg]) => (
                        <option key={key} value={key}>{cfg.icon} {cfg.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Priority & Status */}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 800 }}>⚡ درجة الأولوية والاستعجال *</label>
                    <select 
                      className="form-select"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    >
                      <option value="urgent">🔥 عاجل جداً (أولوية قصوى)</option>
                      <option value="high">🔴 أولوية مرتفعة</option>
                      <option value="medium">🟡 أولوية متوسطة</option>
                      <option value="low">🟢 أولوية عادية</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 800 }}>📌 حالة المهمة الحالية *</label>
                    <select 
                      className="form-select"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    >
                      <option value="pending">⏳ قيد الانتظار (لم يبدأ بعد)</option>
                      <option value="in_progress">⚙️ قيد التنفيذ والعمل</option>
                      <option value="in_review">🔍 بانتظار المراجعة والاعتماد</option>
                      <option value="completed">✅ مكتملة ومُنجزة</option>
                      <option value="cancelled">❌ ملغاة</option>
                    </select>
                  </div>
                </div>

                {/* Due Date & Time */}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: 800 }}>📅 تاريخ موعد الاستحقاق / التسليم *</label>
                    <input 
                      type="date" 
                      className="form-input" 
                      required
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">⏰ وقت التسليم المستهدف</label>
                    <input 
                      type="time" 
                      className="form-input" 
                      value={dueTime}
                      onChange={(e) => setDueTime(e.target.value)}
                    />
                  </div>
                </div>

                {/* Related Client & Order */}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">العميل المرتبط بالطلبية (اختياري)</label>
                    <input 
                      type="text" 
                      list="clients-list"
                      className="form-input" 
                      placeholder="اختر أو اكتب اسم العميل..."
                      value={relatedClient}
                      onChange={(e) => setRelatedClient(e.target.value)}
                    />
                    <datalist id="clients-list">
                      {contacts.map(c => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="form-group">
                    <label className="form-label">رقم الطلبية / الفاتورة / عرض السعر (اختياري)</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="مثال: INV-2026-05 أو طلبية واتساب"
                      value={relatedOrder}
                      onChange={(e) => setRelatedOrder(e.target.value)}
                    />
                  </div>
                </div>

                {/* Subtasks (Checklist) */}
                <div style={{
                  padding: '1rem',
                  backgroundColor: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1'
                }}>
                  <label className="form-label" style={{ fontWeight: 800, marginBottom: '0.4rem', color: '#1e3a8a' }}>
                    ☑️ خطوات العمل الفرعية (Checklist):
                  </label>
                  <p style={{ margin: '0 0 0.6rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    قسّم المهمة إلى خطوات صغيرة يمكن للموظف شطبها خطوة بخطوة
                  </p>

                  {/* Add Subtask Input */}
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <input 
                      type="text" 
                      className="form-input"
                      placeholder="اكتب خطوة عمل واضغط إضافة..."
                      value={newSubtaskText}
                      onChange={(e) => setNewSubtaskText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSubtask();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={handleAddSubtask}
                      style={{ whiteSpace: 'nowrap', fontWeight: 800 }}
                    >
                      + إضافة خطوة
                    </button>
                  </div>

                  {/* Subtasks List */}
                  {subtasks.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {subtasks.map((st, index) => (
                        <div 
                          key={st.id} 
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'space-between',
                            padding: '0.35rem 0.6rem',
                            backgroundColor: 'white',
                            borderRadius: '6px',
                            border: '1px solid #e2e8f0',
                            fontSize: '0.82rem'
                          }}
                        >
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', flex: 1 }}>
                            <input 
                              type="checkbox" 
                              checked={st.completed}
                              onChange={() => {
                                setSubtasks(prev => prev.map(s => s.id === st.id ? { ...s, completed: !s.completed } : s));
                              }}
                            />
                            <span style={{ textDecoration: st.completed ? 'line-through' : 'none', color: st.completed ? '#94a3b8' : '#0f172a' }}>
                              {index + 1}. {st.text}
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveSubtask(st.id)}
                            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0 4px' }}
                            title="حذف الخطوة"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Additional Notes */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">ملاحظات إضافية</label>
                  <textarea 
                    className="form-textarea" 
                    rows={2}
                    placeholder="أي ملاحظات خاصة أخرى..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setIsModalOpen(false)}>
                  إلغاء
                </button>
                <button type="submit" className="btn btn-primary" style={{ fontWeight: 800 }}>
                  {editingTask ? 'حفظ التعديلات' : 'اعتماد وتكليف المهمة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
