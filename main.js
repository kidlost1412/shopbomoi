// ----- CONFIGURATION -----
const appsScriptUrl = 'https://script.google.com/macros/s/AKfycbxRHV5atWrdfyWhH_0bv4CUW6EAXjIb1tL8gLJbXYOfToghV1WC4LTQgxDabjGOHa9-/exec'; // !!! THAY URL WEB APP CỦA BẠN VÀO ĐÂY !!!
const TONG_DON_STATUSES = ['Đã nhận', 'Đã gửi hàng', 'Đang đóng hàng', 'Đã hoàn', 'Đang hoàn'];
const DA_HOAN = 'Đã hoàn';
const DANG_HOAN = 'Đang hoàn';
const DANG_DONG_HANG = 'Đang đóng hàng';
const DA_XAC_NHAN = 'Đã xác nhận';
const DA_HUY = 'Đã huỷ';
const DA_GUI_HANG = 'Đã gửi hàng';
const DA_NHAN = 'Đã nhận';

// Map cho các trạng thái
const STATUS_MAP = {
    'all': { 
        display: 'Tất cả', 
        filter: () => true,
        cardId: 'stat-total-orders',
        revenueId: 'stat-all-revenue'
    },
    'completed': { 
        display: 'Đã nhận hàng', 
        filter: (order) => order.status === DA_NHAN,
        cardId: 'stat-completed-orders',
        revenueId: 'stat-completed-revenue',
        statusValue: DA_NHAN
    },
    'shipped': { 
        display: 'Đã gửi hàng', 
        filter: (order) => order.status === DA_GUI_HANG,
        cardId: 'stat-shipped-orders',
        revenueId: 'stat-shipped-revenue',
        statusValue: DA_GUI_HANG
    },
    'returned': { 
        display: 'Đã hoàn', 
        filter: (order) => order.status === DA_HOAN,
        cardId: 'stat-returned-orders',
        revenueId: 'stat-returned-revenue',
        statusValue: DA_HOAN
    },
    'returning': { 
        display: 'Đang hoàn', 
        filter: (order) => order.status === DANG_HOAN,
        cardId: 'stat-returning-orders',
        revenueId: 'stat-returning-revenue',
        statusValue: DANG_HOAN
    },
    'packing': { 
        display: 'Đang đóng hàng', 
        filter: (order) => order.status === DANG_DONG_HANG,
        cardId: 'stat-packing-orders',
        revenueId: 'stat-packing-revenue',
        statusValue: DANG_DONG_HANG
    },
    'confirmed': { 
        display: 'Đã xác nhận', 
        filter: (order) => order.status === DA_XAC_NHAN,
        cardId: 'stat-confirmed-orders',
        revenueId: 'stat-confirmed-revenue',
        statusValue: DA_XAC_NHAN
    },
    'canceled': { 
        display: 'Đã huỷ', 
        filter: (order) => order.status === DA_HUY,
        cardId: 'stat-canceled-orders',
        revenueId: 'stat-canceled-revenue',
        statusValue: DA_HUY
    }
};

// Các màu trạng thái
const STATUS_COLORS = { 
    [DA_NHAN]: {bg: '#0acf97', text: 'white'}, 
    [DA_GUI_HANG]: {bg: '#39afd1', text: 'white'}, 
    [DANG_DONG_HANG]: {bg: '#007bff', text: 'white'}, 
    [DA_HOAN]: {bg: '#ffbc00', text: 'white'}, 
    [DANG_HOAN]: {bg: '#fd7e14', text: 'white'}, 
    [DA_HUY]: {bg: '#fa5c7c', text: 'white'}, 
    [DA_XAC_NHAN]: {bg: '#6c7293', text: 'white'}
};

// ----- DOM ELEMENTS ----- 
// Note: Specific elements for each tab might be better placed in their respective files,
// but common elements are kept here.
const loadingOverlay = document.getElementById('loading-overlay');
const errorMessageDiv = document.getElementById('error-message');
const lastUpdateTime = document.getElementById('last-update-time');
const tiktokLastUpdateTime = document.getElementById('tiktok-last-update-time'); // For TikTok tab

// ----- DATA STORAGE ----- 
// These are global/shared between tabs
let allOrders = [];
let rawData = []; // Holds the main order data from 'orders'
let rutveData = []; // Holds data from 'rutve' sheet (withdrawals and deposits)
let affiliateRawData = []; // <<-- Holds the raw affiliate data from 'donaff'
let ordersData = []; // Holds processed data for the Overview tab

// Server-provided column map (from Apps Script)
let serverColumnMap = {};

// ----- CHART VARIABLES -----
// Instances might be better managed within tab-specific files if charts don't overlap
let revenueChartInstance = null;
let statusChartInstance = null;
let verificationChartInstance = null; // For TikTok tab

// ----- FLATPICKR INSTANCES -----
let flatpickrInstance = null;
let tiktokFlatpickrInstance = null;

// ----- HELPER FUNCTIONS -----
const formatCurrency = (value) => typeof value === 'number' ? value.toLocaleString('vi-VN', { style: 'currency', currency: 'VND' }) : '0₫';

const getMonthRange = (date) => {
    const year = date.getFullYear(); 
    const month = date.getMonth();
    return { start: new Date(year, month, 1), end: new Date(year, month + 1, 0) };
};

const getYearRange = (date) => {
     const year = date.getFullYear();
     return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
};

const formatDateForPicker = (date) => {
     if (!date) return '';
     const d = new Date(date);
     const m = '' + (d.getMonth() + 1);
     const day = '' + d.getDate();
     const y = d.getFullYear();
     return [y, m.padStart(2, '0'), day.padStart(2, '0')].join('-');
};

// Helper to format date string like "DD/MM/YYYY" from various inputs
function formatDateFromColumn(dateString) {
    if (!dateString) return null;

    // Handle pre-formatted YYYY-MM-DD
    if (typeof dateString === 'string' && dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const parts = dateString.split('-');
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    // Handle JS Date object
    if (dateString instanceof Date && !isNaN(dateString)) {
        const day = String(dateString.getDate()).padStart(2, '0');
        const month = String(dateString.getMonth() + 1).padStart(2, '0');
        const year = dateString.getFullYear();
        return `${day}/${month}/${year}`;
    }

    // Handle Excel date serial number (simple check)
    if (typeof dateString === 'number' && dateString > 10000) {
        try {
            // Basic conversion for Excel dates (requires more robust library for accuracy)
            const excelEpoch = new Date(1899, 11, 30);
            const jsDate = new Date(excelEpoch.getTime() + dateString * 24 * 60 * 60 * 1000);
            if (!isNaN(jsDate)) {
                return formatDateFromColumn(jsDate); // Recursive call with Date object
            }
        } catch (e) { /* Ignore conversion error */ }
    }
    
    // Handle "HH:MM DD/MM/YYYY"
    if (typeof dateString === 'string' && dateString.includes(' ') && dateString.includes('/')) {
        const parts = dateString.split(' ');
        // Find the part that looks like a date
        datePart = parts.find(part => part.includes('/') && part.split('/').length === 3);
    }
    // Handle "DD/MM/YYYY"
    else if (typeof dateString === 'string' && dateString.includes('/') && dateString.split('/').length === 3) {
        datePart = dateString;
    }

    if (datePart) {
        // Use the existing parseVietnameseDate helper
        return parseVietnameseDate(datePart);
    }

    return null; // Return null if format is unrecognizable
}

// Helper to parse a date string (DD/MM/YYYY) into a Date object
function parseVietnameseDate(dateString) {
    if (!dateString || typeof dateString !== 'string') return null;
    const parts = dateString.split('/');
    if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1; // JS months are 0-indexed
        const year = parseInt(parts[2], 10);
        if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
            const date = new Date(year, month, day);
            // Basic validation
            if (date.getFullYear() === year && date.getMonth() === month && date.getDate() === day) {
                return date;
            }
        }
    }
    return null;
}

// Helper to parse revenue strings into numbers
function parseRevenueValue(revenueString) {
    if (revenueString === null || revenueString === undefined) return 0; // Handle null/undefined explicitly

    const str = String(revenueString).trim();
    if (str === '') return 0; // Handle empty strings

    // Remove currency symbols (₫, VND), thousand separators (.), and replace decimal comma (,) if present
    const cleanedStr = str.replace(/₫|VND|\./g, '').replace(',', '.');

    const value = parseFloat(cleanedStr);

    // Return 0 if parsing fails (results in NaN)
    return isNaN(value) ? 0 : value;
}

/**
 * Parses date strings commonly found in TikTok data like "HH:MM DD/MM/YYYY" or "DD/MM/YYYY".
 * @param {string | Date} dateInput - The date string or a Date object.
 * @returns {Date | null} A Date object or null if parsing fails.
 */
function formatDateFromTiktokFormat(dateInput) {
    if (!dateInput) return null;

    // If it's already a valid Date object, return it
    if (dateInput instanceof Date && !isNaN(dateInput)) {
        return dateInput;
    }

    const dateString = String(dateInput);
    let datePart = null;

    // Handle "HH:MM DD/MM/YYYY"
    if (dateString.includes(' ') && dateString.includes('/')) {
        const parts = dateString.split(' ');
        // Find the part that looks like a date
        datePart = parts.find(part => part.includes('/') && part.split('/').length === 3);
    }
    // Handle "DD/MM/YYYY"
    else if (dateString.includes('/') && dateString.split('/').length === 3) {
        datePart = dateString;
    }

    if (datePart) {
        // Use the existing parseVietnameseDate helper
        return parseVietnameseDate(datePart);
    }

    return null;
}

// ----- UI Interaction -----
function showLoading(message = "Đang xử lý...") { 
    if (loadingOverlay) {
        const p = loadingOverlay.querySelector('p');
        if (p) p.textContent = message;
        loadingOverlay.classList.remove('hidden'); 
    }
}
function hideLoading() { 
    if (loadingOverlay) {
        loadingOverlay.classList.add('hidden'); 
    }
}
function showError(message) { 
    if (errorMessageDiv) {
        errorMessageDiv.textContent = message; 
        if(message && message.trim() !== '') {
            errorMessageDiv.classList.remove('hidden');
        } else {
            errorMessageDiv.classList.add('hidden');
        }
    }
}
function hideError() { 
    if (errorMessageDiv) {
        errorMessageDiv.classList.add('hidden'); 
    }
}

// ----- Toast Notification -----
function showSuccessToast(message) {
    // Check if Bootstrap bundle is loaded
    if (typeof bootstrap === 'undefined' || typeof bootstrap.Toast === 'undefined') {
        console.warn('Bootstrap Toast component not found. Cannot display toast.');
        alert(message); // Fallback to alert
        return;
    }

    // Create toast element dynamically
    const toastContainer = document.getElementById('toast-container') || createToastContainer();
    
    const toastId = `toast-${Date.now()}`;
    const toastHTML = `
        <div id="${toastId}" class="toast align-items-center text-white bg-success border-0" role="alert" aria-live="assertive" aria-atomic="true">
            <div class="d-flex">
                <div class="toast-body">
                    <i class="bi bi-check-circle-fill me-2"></i> ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        </div>
    `;
    
    toastContainer.insertAdjacentHTML('beforeend', toastHTML);
    
    const toastElement = document.getElementById(toastId);
    const toastInstance = new bootstrap.Toast(toastElement, { delay: 3000 });
    
    toastElement.addEventListener('hidden.bs.toast', () => {
        toastElement.remove(); // Remove the element from DOM after fading out
    });
    
    toastInstance.show();
}

function createToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.position = 'fixed';
        container.style.top = '1rem';
        container.style.right = '1rem';
        container.style.zIndex = '1090'; // Ensure it's above most elements
        document.body.appendChild(container);
    }
    return container;
}

// ----- LAST UPDATE TIME -----
function updateLastUpdateTimeDisplay() {
    const timestamp = localStorage.getItem('orderDataTimestamp');
    const timeString = timestamp ? `Dữ liệu cập nhật: ${new Date(timestamp).toLocaleString('vi-VN')}` : '';
    if (lastUpdateTime) {
        lastUpdateTime.textContent = timeString;
    }
    if (tiktokLastUpdateTime) {
        tiktokLastUpdateTime.textContent = timeString;
    }
}

// ----- DATA FETCHING & INITIAL PROCESSING -----

/**
 * Fetches data from the Google Apps Script URL.
 * Handles the new JSON structure { orders: [], withdrawals: [] }.
 * Stores data in global variables rawData and withdrawalData.
 * @param {boolean} forceRefresh - If true, bypasses any potential caching (not implemented yet).
 * @returns {Promise<boolean>} - True if successful, false otherwise.
 */
async function fetchData(forceRefresh = false) {
    console.log("fetchData() called, forceRefresh =", forceRefresh);
    showLoading("Đang tải dữ liệu từ Google Sheet..."); 
    // Use the configured Apps Script URL
    const scriptUrl = appsScriptUrl;

    try {
        console.log("Fetching data from URL:", scriptUrl);
        const response = await fetch(scriptUrl);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        console.log("Data fetched successfully, processing...");

        // --- Data Validation and Storage ---
        if (data && typeof data === 'object' && 
            data.orders && Array.isArray(data.orders) && 
            data.rutveData && Array.isArray(data.rutveData) &&
            data.affiliateData && Array.isArray(data.affiliateData)) { 
            
            // Store order data
            rawData = data.orders;

            // Store server column mapping
            if (data.columnMap) {
                serverColumnMap = data.columnMap;
            }

            // Store withdrawal data
            rutveData = data.rutveData;
            console.log(`Fetched ${rutveData.length} withdrawal/deposit records.`);
            
            // Store affiliate data
            affiliateRawData = data.affiliateData;
            console.log(`Fetched ${affiliateRawData.length} affiliate records.`);
            
            // --- Process data for Overview Tab --- 
            if (typeof processRawDataIntoOrders === 'function' && typeof processOrderDates === 'function') {
                allOrders = processRawDataIntoOrders(rawData);
                processOrderDates(allOrders);
            } else {
                allOrders = [];
            }
            // -------------------------------------

            hideLoading(); 
            updateLastUpdateTimeDisplay();
            return true; // Indicate success
        } else {
            let errorDetail = "Dữ liệu nhận được không đúng định dạng.";
            if (!data) errorDetail += " Response trống.";
            else if (typeof data !== 'object') errorDetail += ` Kiểu dữ liệu không phải object (${typeof data}).`;
            else {
                if (!data.orders || !Array.isArray(data.orders)) errorDetail += " Thiếu 'orders'.";
                if (!data.rutveData || !Array.isArray(data.rutveData)) errorDetail += " Thiếu 'rutveData'.";
                if (!data.affiliateData || !Array.isArray(data.affiliateData)) errorDetail += " Thiếu 'affiliateData'.";
            }
             hideLoading();
             throw new Error(errorDetail);
        }

    } catch (error) {
        hideLoading();
        showError(`Không thể tải dữ liệu: ${error.message}. Vui lòng kiểm tra lại link Google Script hoặc kết nối mạng.`);
        // Reset global data on fetch error
        rawData = [];
        rutveData = [];
        affiliateRawData = [];
        allOrders = [];
        return false; // Indicate failure
    }
}

// ----- INITIALIZATION ----- 
// This will call initialization functions from the tab-specific files
document.addEventListener('DOMContentLoaded', async function() {
    // Create toast container on load
    createToastContainer();

    // Initialize Overview Tab specific elements and logic
    if (typeof initOverviewTab === 'function') {
        await initOverviewTab(); // Make sure it can handle async initialization if needed
    }

    // Initialize TikTok Money Tab specific elements and logic
    if (typeof initTiktokMoneyTab === 'function') {
        initTiktokMoneyTab();
    }

    // Initialize Affiliate Tab specific elements and logic
    if (typeof initAffiliateTab === 'function') {
        initAffiliateTab(); // <<-- Gọi hàm init cho tab AFF
    }

    // Setup Tab Change Listeners (if needed globally)
    document.querySelectorAll('button[data-bs-toggle="tab"]').forEach(tab => {
        tab.addEventListener('shown.bs.tab', function(event) {
            // Add any logic needed when tabs change, e.g., resizing charts
            if (event.target.id === 'home-tab') {
                if (revenueChartInstance) revenueChartInstance.resize();
                if (statusChartInstance) statusChartInstance.resize();
                
                // Fix height issues after tab switch
                adjustTabContentHeight();
            } else if (event.target.id === 'tiktok-money-tab') {
                if (verificationChartInstance) verificationChartInstance.resize();
                // Optionally trigger data refresh/update for the TikTok tab if needed
                if (typeof refreshTiktokMoneyData === 'function') {
                     refreshTiktokMoneyData(); // Assuming such a function exists in tiktokMoneyTab.js
                }
                
                // Fix height issues after tab switch
                adjustTabContentHeight();
            } else if (event.target.id === 'affiliate-tab') {
                // Gọi hàm cập nhật/làm mới dữ liệu cho tab AFF nếu cần
                if (typeof refreshAffiliateData === 'function') {
                    refreshAffiliateData(); 
                }
                adjustTabContentHeight(); // Đảm bảo chiều cao đúng
            }
        });
    });
    
    // Đảm bảo không có khoảng trống dư thừa khi tải trang
    adjustTabContentHeight();
}); 

/**
 * Điều chỉnh chiều cao nội dung của các tab để ngăn khoảng trống dư thừa
 */
function adjustTabContentHeight() {
    // Xác định tab đang active
    const activeTab = document.querySelector('.tab-pane.active');
    if (!activeTab) return;
    
    // Reset chiều cao của tất cả tab
    document.querySelectorAll('.tab-pane').forEach(tabPane => {
        if (tabPane !== activeTab) {
            tabPane.style.height = '0';
            tabPane.style.overflow = 'hidden';
        }
    });
    
    // Thiết lập chiều cao tự động cho tab đang active
    activeTab.style.height = 'auto';
    activeTab.style.overflow = 'visible';
    
    // Điều chỉnh content container
    const contentContainer = activeTab.querySelector('.content-container');
    if (contentContainer) {
        contentContainer.style.height = 'auto';
        contentContainer.style.overflow = 'visible';
    }
    
    // Đảm bảo order-list-section hiển thị đúng nếu đang hiển thị
    const orderListSection = document.getElementById('order-list-section');
    if (orderListSection && !orderListSection.classList.contains('hidden')) {
        orderListSection.style.marginBottom = '0';
    }
    
    // Kiểm tra xem đang ở mobile hay không
    if (window.innerWidth <= 767.98) {
        // Trên mobile, thêm một padding nhỏ dưới cùng để tránh bị cắt
        document.querySelector('.container-fluid').style.paddingBottom = '0.5rem';
        
        // Đảm bảo không có khoảng trống từ mainTabsContent
        document.getElementById('mainTabsContent').style.paddingBottom = '0';
        document.getElementById('mainTabsContent').style.marginBottom = '0';
    }
} 