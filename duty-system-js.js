// State Management
let currentUser = null;
let employees = [];
let records = {};
let authMode = 'login';
let loginAttempts = 0;
let isLocked = false;
let lockTimer = 0;
let lockInterval = null;

const statuses = ['มาทำเวร', 'ไม่ทำเวร', 'ลาป่วย', 'ขาด', 'ทำชด'];

// Helper Functions
const getCurrentDate = () => new Date().toISOString().split('T')[0];

const simpleHash = async (text) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

// Storage Functions
const loadUserData = async () => {
    if (!currentUser) return;
    
    try {
        const empKey = `employees_${currentUser}`;
        const recKey = `records_${currentUser}`;
        
        const empResult = await window.storage.get(empKey);
        const recResult = await window.storage.get(recKey);
        
        if (empResult) {
            employees = JSON.parse(empResult.value);
        }
        if (recResult) {
            records = JSON.parse(recResult.value);
        }
        
        renderEmployeeList();
        updateSummary();
    } catch (error) {
        console.log('ไม่มีข้อมูลเดิม เริ่มต้นใหม่');
    }
};

const saveUserData = async () => {
    if (!currentUser) return;
    
    try {
        const empKey = `employees_${currentUser}`;
        const recKey = `records_${currentUser}`;
        
        await window.storage.set(empKey, JSON.stringify(employees));
        await window.storage.set(recKey, JSON.stringify(records));
    } catch (error) {
        console.error('Error saving:', error);
    }
};

// Auth Functions
const checkLockStatus = () => {
    const lockUntil = localStorage.getItem('lockUntil');
    if (lockUntil) {
        const remaining = Math.floor((parseInt(lockUntil) - Date.now()) / 1000);
        if (remaining > 0) {
            isLocked = true;
            lockTimer = remaining;
            startLockTimer();
            updateLockUI();
        } else {
            localStorage.removeItem('lockUntil');
        }
    }
};

const startLockTimer = () => {
    if (lockInterval) clearInterval(lockInterval);
    
    lockInterval = setInterval(() => {
        lockTimer--;
        updateLockUI();
        
        if (lockTimer <= 0) {
            clearInterval(lockInterval);
            isLocked = false;
            loginAttempts = 0;
            updateLockUI();
        }
    }, 1000);
};

const updateLockUI = () => {
    const lockWarning = document.getElementById('lockWarning');
    const lockTimerEl = document.getElementById('lockTimer');
    const authButton = document.getElementById('authButton');
    const inputs = document.querySelectorAll('#authModal input');
    
    if (isLocked && lockTimer > 0) {
        lockWarning.classList.remove('hidden');
        const minutes = Math.floor(lockTimer / 60);
        const seconds = lockTimer % 60;
        lockTimerEl.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
        authButton.disabled = true;
        inputs.forEach(input => input.disabled = true);
    } else {
        lockWarning.classList.add('hidden');
        authButton.disabled = false;
        inputs.forEach(input => input.disabled = false);
    }
};

const handleFailedLogin = () => {
    loginAttempts++;
    
    if (loginAttempts >= 5) {
        const lockUntil = Date.now() + (5 * 60 * 1000);
        localStorage.setItem('lockUntil', lockUntil.toString());
        isLocked = true;
        lockTimer = 300;
        startLockTimer();
        updateLockUI();
        alert('พยายามเข้าสู่ระบบผิดหลายครั้ง บัญชีถูกล็อคชั่วคราว 5 นาที');
    } else {
        alert(`ข้อมูลการเข้าสู่ระบบไม่ถูกต้อง (เหลือ ${5 - loginAttempts} ครั้ง)`);
    }
    document.getElementById('password').value = '';
};

const validateRegisterForm = () => {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const errors = {};
    
    if (!username.trim()) {
        errors.username = 'กรุณากรอกชื่อผู้ใช้';
    }
    
    if (!password.trim()) {
        errors.password = 'กรุณากรอกรหัสผ่าน';
    } else if (password.length < 8) {
        errors.password = 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
    } else {
        const hasUpperCase = /[A-Z]/.test(password);
        const hasLowerCase = /[a-z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        
        if (!hasUpperCase || !hasLowerCase || !hasNumber) {
            errors.password = 'รหัสผ่านต้องมีทั้งตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก และตัวเลข';
        }
    }
    
    if (!confirmPassword.trim()) {
        errors.confirmPassword = 'กรุณายืนยันรหัสผ่าน';
    } else if (password !== confirmPassword) {
        errors.confirmPassword = 'รหัสผ่านไม่ตรงกัน';
    }
    
    return errors;
};

const validateLoginForm = () => {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errors = {};
    
    if (!username.trim()) {
        errors.username = 'กรุณากรอกชื่อผู้ใช้';
    }
    
    if (!password.trim()) {
        errors.password = 'กรุณากรอกรหัสผ่าน';
    }
    
    return errors;
};

const displayErrors = (errors) => {
    // Clear all errors
    document.getElementById('usernameError').textContent = '';
    document.getElementById('passwordError').textContent = '';
    document.getElementById('confirmPasswordError').textContent = '';
    document.getElementById('username').classList.remove('error');
    document.getElementById('password').classList.remove('error');
    document.getElementById('confirmPassword').classList.remove('error');
    
    // Display errors
    if (errors.username) {
        document.getElementById('usernameError').textContent = errors.username;
        document.getElementById('username').classList.add('error');
    }
    if (errors.password) {
        document.getElementById('passwordError').textContent = errors.password;
        document.getElementById('password').classList.add('error');
    }
    if (errors.confirmPassword) {
        document.getElementById('confirmPasswordError').textContent = errors.confirmPassword;
        document.getElementById('confirmPassword').classList.add('error');
    }
};

const handleRegister = async () => {
    const errors = validateRegisterForm();
    if (Object.keys(errors).length > 0) {
        displayErrors(errors);
        return;
    }
    
    displayErrors({});
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    try {
        const userKey = `user_${username}`;
        
        try {
            const existingUser = await window.storage.get(userKey);
            if (existingUser) {
                displayErrors({ username: 'ชื่อผู้ใช้นี้มีคนใช้แล้ว' });
                return;
            }
        } catch (e) {
            // ไม่มีผู้ใช้นี้ ดำเนินการต่อ
        }
        
        const salt = crypto.getRandomValues(new Uint8Array(16))
            .reduce((str, byte) => str + byte.toString(16).padStart(2, '0'), '');
        
        const hashedPassword = await simpleHash(password + salt);
        const userData = JSON.stringify({ hash: hashedPassword, salt: salt });
        const result = await window.storage.set(userKey, userData);
        
        if (result) {
            const sessionToken = await simpleHash(username + Date.now());
            sessionStorage.setItem('sessionToken', sessionToken);
            
            currentUser = username;
            localStorage.setItem('currentUser', username);
            
            document.getElementById('authModal').classList.add('hidden');
            document.getElementById('mainApp').classList.remove('hidden');
            document.getElementById('currentUserDisplay').textContent = username;
            
            loadUserData();
            alert('สมัครสมาชิกสำเร็จ!');
        }
    } catch (error) {
        console.error('Register error:', error);
        alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
    }
};

const handleLogin = async () => {
    if (isLocked) {
        alert(`บัญชีถูกล็อค กรุณารออีก ${lockTimer} วินาที`);
        return;
    }
    
    const errors = validateLoginForm();
    if (Object.keys(errors).length > 0) {
        displayErrors(errors);
        return;
    }
    
    displayErrors({});
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    try {
        const userKey = `user_${username}`;
        
        try {
            const userResult = await window.storage.get(userKey);
            
            if (!userResult) {
                handleFailedLogin();
                return;
            }
            
            const userData = JSON.parse(userResult.value);
            const hashedInputPassword = await simpleHash(password + userData.salt);
            
            if (hashedInputPassword !== userData.hash) {
                handleFailedLogin();
                return;
            }
            
            const sessionToken = await simpleHash(username + Date.now());
            sessionStorage.setItem('sessionToken', sessionToken);
            
            currentUser = username;
            localStorage.setItem('currentUser', username);
            loginAttempts = 0;
            
            document.getElementById('authModal').classList.add('hidden');
            document.getElementById('mainApp').classList.remove('hidden');
            document.getElementById('currentUserDisplay').textContent = username;
            
            loadUserData();
        } catch (e) {
            handleFailedLogin();
        }
    } catch (error) {
        console.error('Login error:', error);
        alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
    }
};

const handleLogout = () => {
    currentUser = null;
    localStorage.removeItem('currentUser');
    sessionStorage.removeItem('sessionToken');
    employees = [];
    records = {};
    
    document.getElementById('mainApp').classList.add('hidden');
    document.getElementById('authModal').classList.remove('hidden');
};

const toggleAuthMode = () => {
    authMode = authMode === 'login' ? 'register' : 'login';
    
    const subtitle = document.getElementById('authSubtitle');
    const confirmGroup = document.getElementById('confirmPasswordGroup');
    const buttonText = document.getElementById('authButtonText');
    const toggleButton = document.getElementById('toggleAuthMode');
    
    if (authMode === 'register') {
        subtitle.textContent = 'สมัครสมาชิกใหม่';
        confirmGroup.classList.remove('hidden');
        buttonText.textContent = 'สมัครสมาชิก';
        toggleButton.textContent = 'มีบัญชีแล้ว? เข้าสู่ระบบ';
    } else {
        subtitle.textContent = 'เข้าสู่ระบบเพื่อดูข้อมูลของคุณ';
        confirmGroup.classList.add('hidden');
        buttonText.textContent = 'เข้าสู่ระบบ';
        toggleButton.textContent = 'ยังไม่มีบัญชี? สมัครสมาชิก';
    }
    
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    document.getElementById('confirmPassword').value = '';
    displayErrors({});
};

// Employee Management
const addEmployee = () => {
    const nameInput = document.getElementById('newEmployeeName');
    const name = nameInput.value.trim();
    
    if (name) {
        const newEmployee = {
            id: Date.now(),
            name: name,
            order: employees.length + 1
        };
        
        employees.push(newEmployee);
        saveUserData();
        renderEmployeeList();
        updateSummary();
        nameInput.value = '';
    }
};

const removeEmployee = (id) => {
    employees = employees.filter(emp => emp.id !== id)
        .map((emp, index) => ({ ...emp, order: index + 1 }));
    saveUserData();
    renderEmployeeList();
    updateSummary();
};

const updateStatus = (empId, status) => {
    const selectedDate = document.getElementById('selectedDate').value;
    const key = `${selectedDate}_${empId}`;
    const currentReason = records[key]?.reason || '';
    
    records[key] = { status, reason: currentReason, timestamp: Date.now() };
    saveUserData();
    renderEmployeeList();
    updateSummary();
};

const updateReason = (empId, reason) => {
    const selectedDate = document.getElementById('selectedDate').value;
    const key = `${selectedDate}_${empId}`;
    
    if (records[key]) {
        records[key].reason = reason;
        saveUserData();
    }
};

const getStatus = (empId) => {
    const selectedDate = document.getElementById('selectedDate').value;
    const key = `${selectedDate}_${empId}`;
    return records[key] || { status: '', reason: '' };
};

// Render Functions
const getStatusIcon = (status) => {
    const icons = {
        'มาทำเวร': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>',
        'ไม่ทำเวร': '<circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line>',
        'ลาป่วย': '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>',
        'ขาด': '<circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line>',
        'ทำชด': '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>',
        '': '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>'
    };
    
    const colors = {
        'มาทำเวร': 'icon-present',
        'ไม่ทำเวร': 'icon-absent',
        'ลาป่วย': 'icon-sick',
        'ขาด': 'icon-missing',
        'ทำชด': 'icon-makeup',
        '': 'icon-unchecked'
    };
    
    return `<svg class="${colors[status]}" viewBox="0 0 24 24" fill="none" stroke="currentColor">${icons[status]}</svg>`;
};

const getStatusClass = (status) => {
    const classes = {
        'มาทำเวร': 'status-present',
        'ไม่ทำเวร': 'status-absent',
        'ลาป่วย': 'status-sick',
        'ขาด': 'status-missing',
        'ทำชด': 'status-makeup',
        '': 'status-unchecked'
    };
    return classes[status] || 'status-unchecked';
};

const getSummary = () => {
    const summary = { 'มาทำเวร': 0, 'ไม่ทำเวร': 0, 'ลาป่วย': 0, 'ขาด': 0, 'ทำชด': 0, 'ยังไม่เช็ค': 0 };
    
    employees.forEach(emp => {
        const status = getStatus(emp.id).status;
        if (status === '') {
            summary['ยังไม่เช็ค']++;
        } else {
            summary[status]++;
        }
    });
    
    return summary;
};

const updateSummary = () => {
    const summary = getSummary();
    const summaryGrid = document.getElementById('summaryGrid');
    
    const statusConfig = [
        { key: 'มาทำเวร', class: 'status-present' },
        { key: 'ไม่ทำเวร', class: 'status-absent' },
        { key: 'ลาป่วย', class: 'status-sick' },
        { key: 'ขาด', class: 'status-missing' },
        { key: 'ทำชด', class: 'status-makeup' },
        { key: 'ยังไม่เช็ค', class: 'status-unchecked' }
    ];
    
    summaryGrid.innerHTML = statusConfig.map(config => `
        <div class="summary-card ${config.class}">
            <div class="icon">${getStatusIcon(config.key === 'ยังไม่เช็ค' ? '' : config.key)}</div>
            <div class="label">${config.key}</div>
            <div class="count">${summary[config.key] || 0}</div>
        </div>
    `).join('');
};

const renderEmployeeList = () => {
    const employeeList = document.getElementById('employeeList');
    const emptyState = document.getElementById('emptyState');
    
    if (employees.length === 0) {
        employeeList.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    const sortedEmployees = [...employees].sort((a, b) => a.order - b.order);
    
    employeeList.innerHTML = sortedEmployees.map(emp => {
        const status = getStatus(emp.id);
        const needsReason = ['ไม่ทำเวร', 'ลาป่วย', 'ขาด'].includes(status.status);
        
        return `
            <div class="employee-card ${getStatusClass(status.status)}">
                <div class="employee-header">
                    <div class="employee-info">
                        <div class="employee-number">${emp.order}</div>
                        <div class="employee-details">
                            <div class="employee-name">${emp.name}</div>
                            <div class="employee-status">
                                ${getStatusIcon(status.status)}
                                <span>${status.status === '' ? 'ยังไม่เช็ค' : status.status}</span>
                            </div>
                        </div>
                    </div>
                    <button class="btn-remove" onclick="removeEmployee(${emp.id})">ลบ</button>
                </div>
                <div class="status-buttons">
                    ${statuses.map(s => `
                        <button class="btn-status ${status.status === s ? 'active' : ''}" 
                                onclick="updateStatus(${emp.id}, '${s}')">
                            ${s}
                        </button>
                    `).join('')}
                </div>
                ${needsReason ? `
                    <input type="text" class="reason-input" 
                           placeholder="สาเหตุ/หมายเหตุ..." 
                           value="${status.reason}"
                           onchange="updateReason(${emp.id}, this.value)">
                ` : ''}
            </div>
        `;
    }).join('');
};

// Report Generation
const generateReport = () => {
    const selectedDate = document.getElementById('selectedDate').value;
    const thaiDate = new Date(selectedDate).toLocaleDateString('th-TH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long'
    });
    
    let report = `📋 รายงานการทำงานในเขตพื้นที่\n`;
    report += `👤 ผู้จัดการ: ${currentUser}\n`;
    report += `📅 วันที่: ${thaiDate}\n`;
    report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    const summary = getSummary();
    report += `📊 สรุปภาพรวม\n`;
    report += `✅ มาทำเขตพื้นที่: ${summary['มาทำเวร']} คน\n`;
    report += `❌ ไม่ทำเขตพื้นที่: ${summary['ไม่ทำเวร']} คน\n`;
    report += `🏥 ลาป่วย: ${summary['ลาป่วย']} คน\n`;
    report += `⚠️ ขาด: ${summary['ขาด']} คน\n`;
    report += `🔄 ทำชด: ${summary['ทำชด']} คน\n`;
    report += `⏳ ยังไม่เช็ค: ${summary['ยังไม่เช็ค']} คน\n`;
    report += `━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    const sortedEmployees = [...employees].sort((a, b) => a.order - b.order);
    
    statuses.forEach(status => {
        const filtered = sortedEmployees.filter(emp => getStatus(emp.id).status === status);
        if (filtered.length > 0) {
            const emoji = status === 'มาทำเวร' ? '✅' : 
                         status === 'ไม่ทำเวร' ? '❌' : 
                         status === 'ลาป่วย' ? '🏥' : 
                         status === 'ขาด' ? '⚠️' : '🔄';
            report += `${emoji} ${status} (${filtered.length} คน)\n`;
            filtered.forEach(emp => {
                const info = getStatus(emp.id);
                report += `   ${emp.order}. ${emp.name}`;
                if (info.reason) {
                    report += ` - ${info.reason}`;
                }
                report += `\n`;
            });
            report += `\n`;
        }
    });
    
    const notChecked = sortedEmployees.filter(emp => getStatus(emp.id).status === '');
    if (notChecked.length > 0) {
        report += `⏳ ยังไม่เช็ค (${notChecked.length} คน)\n`;
        notChecked.forEach(emp => {
            report += `   ${emp.order}. ${emp.name}\n`;
        });
    }
    
    return report;
};

const copyReport = () => {
    const report = generateReport();
    navigator.clipboard.writeText(report).then(() => {
        const notification = document.getElementById('copyNotification');
        notification.classList.remove('hidden');
        setTimeout(() => {
            notification.classList.add('hidden');
        }, 2000);
    });
};

// Initialize
const init = () => {
    const savedUser = localStorage.getItem('currentUser');
    
    if (savedUser) {
        currentUser = savedUser;
        document.getElementById('authModal').classList.add('hidden');
        document.getElementById('mainApp').classList.remove('hidden');
        document.getElementById('currentUserDisplay').textContent = savedUser;
        loadUserData();
    }
    
    checkLockStatus();
    
    // Set current date
    document.getElementById('selectedDate').value = getCurrentDate();
    
    // Event Listeners
    document.getElementById('authButton').addEventListener('click', () => {
        if (authMode === 'login') {
            handleLogin();
        } else {
            handleRegister();
        }
    });
    
    document.getElementById('toggleAuthMode').addEventListener('click', toggleAuthMode);
    document.getElementById('logoutButton').addEventListener('click', handleLogout);
    document.getElementById('addEmployeeButton').addEventListener('click', addEmployee);
    document.getElementById('todayButton').addEventListener('click', () => {
        document.getElementById('selectedDate').value = getCurrentDate();
        renderEmployeeList();
        updateSummary();
    });
    document.getElementById('copyReportButton').addEventListener('click', copyReport);
    
    document.getElementById('selectedDate').addEventListener('change', () => {
        renderEmployeeList();
        updateSummary();
    });
    
    document.getElementById('newEmployeeName').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addEmployee();
    });
    
    // Clear errors on input
    ['username', 'password', 'confirmPassword'].forEach(id => {
        document.getElementById(id).addEventListener('input', () => {
            document.getElementById(id).classList.remove('error');
            document.getElementById(id + 'Error').textContent = '';
        });
    });
    
    // Enter key support
    ['username', 'password', 'confirmPassword'].forEach(id => {
        document.getElementById(id).addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                if (authMode === 'login') {
                    handleLogin();
                } else {
                    handleRegister();
                }
            }
        });
    });
};

// Start the app
init();