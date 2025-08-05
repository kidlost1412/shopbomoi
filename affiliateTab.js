// ----- AFFILIATE TAB SPECIFIC ----- 

// ----- HELPER FUNCTIONS (Affiliate Tab) -----
/**
 * Helper to update text content safely (ensure element exists and handle data types).
 * @param {HTMLElement|null} element - The DOM element to update.
 * @param {string|number|null|undefined} value - The value to display.
 * @param {boolean} [isCurrency=false] - Whether to format the value as currency.
 */
function updateText(element, value, isCurrency = false) {
    if (!element) {
        // console.warn("Attempted to update non-existent element with value:", value);
        return;
    }
    let displayValue;
    // Use global formatCurrency if available, otherwise basic formatting
    const formatC = typeof formatCurrency === 'function' ? formatCurrency : (val) => val ? `${val.toLocaleString('vi-VN')}₫` : '0₫'; 

    if (value === undefined || value === null || value === '-' || (typeof value === 'number' && isNaN(value))) {
        displayValue = isCurrency ? formatC(0) : (value === '-' ? '-' : '0'); 
    } else if (typeof value === 'number') {
        displayValue = isCurrency ? formatC(value) : value.toLocaleString('vi-VN');
    } else {
        // Handle potential pre-formatted currency strings or other strings
        displayValue = String(value); 
        // If it looks like a currency string already, leave it, otherwise check if isCurrency flag is true
        if (isCurrency && !displayValue.includes('₫')) { 
             // Attempt to parse and format if it's meant to be currency but isn't formatted
             const numVal = parseFloat(String(value).replace(/[^0-9.-]+/g,""));
             displayValue = formatC(isNaN(numVal) ? 0 : numVal);
        }
    }
    element.textContent = displayValue;
}

// ----- DOM ELEMENTS (Affiliate Tab) -----
let affDatePickerInput;
let affPresetButtons;
let affRefreshBtn;
let affLastUpdateTime;
// Summary Cards
let affStatTotal, affStatCompleted, affStatProcessing, affStatCanceled;
// Top Affiliate Card
let affTopName, affTopRevenue;
// Details Table
let affiliateDetailsTableBody, affiliateDetailsTableFooter;
// Order List Section
// let affiliateOrderListSection, affiliateOrderListName, affiliateOrderListStatus, affiliateOrdersTableBody, closeAffiliateOrderListBtn;
// <<-- THÊM: Tham chiếu đến các element của Modal -->>
let affiliateOrdersModalElement, affiliateOrdersModalInstance;
let modalAffiliateOrderListName, modalAffiliateOrderListStatus, modalAffiliateOrdersTableBody, modalOrderCountInfo;
// <<-- THÊM: Elements cho phân trang -->>
let affItemsPerPageSelect;
let affPaginationContainer;
let affListInfo;
// <<-- THÊM: Tham chiếu đến các element của Modal Pagination -->>
let modalItemsPerPageSelect, modalPaginationContainer, modalContentTypeFilter, modalStatusFilter;

// ----- STATE (Affiliate Tab) -----
let affiliateFlatpickrInstance = null;
let processedAffiliateStats = {}; // Stores { affiliateName: { stats... } }
let filteredAffiliateData = []; // Raw data rows filtered by date and assigned affiliate logic
let allAffiliateDetails = []; // <<-- Lưu trữ toàn bộ danh sách aff đã xử lý
let affCurrentPage = 1;
let affItemsPerPage = 10; // Giá trị mặc định
// <<-- THÊM: State cho phân trang Modal -->>
let modalCurrentPage = 1;
let modalItemsPerPage = 10; // Mặc định 10 dòng trong modal
let currentModalOrders = []; // Lưu danh sách đơn hàng đang hiển thị trong modal
let currentModalAffName = null;
let currentModalStatusFilter = null;

// ----- COLUMN NAMES (from donaff sheet) -----
// Ensuring consistency with potential variations in headers fetched from Apps Script
const AFF_ID_DON_HANG = 'ID đơn hàng'; // A
const AFF_TRANG_THAI = 'Trạng thái đơn hàng'; // L
const AFF_TEN_NHA_SANG_TAO = 'Tên người dùng nhà sáng tạo'; // M
const AFF_LOAI_NOI_DUNG = 'Loại nội dung'; // N
const AFF_TY_LE_HH_TIEU_CHUAN = 'Tỷ lệ hoa hồng tiêu chuẩn'; // S
const AFF_CO_SO_HH_UOC_TINH = 'Cơ sở hoa hồng ước tính'; // T - Giữ lại vì cần cho logic xác định aff chính
const AFF_CO_SO_HH_THUC_TE = 'Cơ sở hoa hồng thực tế'; // V
const AFF_THANH_TOAN_HH_THUC_TE = 'Thanh toán hoa hồng thực tế'; // W
const AFF_TY_LE_HH_QC = 'Tỷ lệ hoa hồng Quảng cáo cửa hàng'; // X
const AFF_THANH_TOAN_HH_QC_UOC_TINH = 'Thanh toán hoa hồng Quảng cáo cửa hàng ước tính'; // Y
const AFF_THOI_GIAN_DA_TAO = 'Thời gian đã tạo'; // AF

// ----- CONSTANTS -----
const AFF_COMPLETED_STATUS = 'Đã hoàn thành';
const AFF_PROCESSING_STATUS = 'Đang xử lý';
const AFF_CANCELED_STATUS = 'Đã hủy'; // Confirming based on previous analysis


// ----- INITIALIZATION (Affiliate Tab) -----
function initAffiliateTab() {
    console.log("Initializing Affiliate Tab...");
    
    // Gán các elements chính, không nằm trong tab pane (thường sẵn sàng sớm hơn)
    affDatePickerInput = document.getElementById('aff-date-range-picker');
    affPresetButtons = document.querySelectorAll('#affiliate-tab-pane button[data-aff-range]'); // Vẫn cần trong tab, nhưng là button
    affRefreshBtn = document.getElementById('aff-refresh-data-btn');
    affLastUpdateTime = document.getElementById('aff-last-update-time');
    affiliateOrdersModalElement = document.getElementById('affiliateOrdersModal'); // Modal thường nằm ngoài tab pane

    // Kiểm tra các elements quan trọng ban đầu
    if (!affDatePickerInput || !affRefreshBtn || !affLastUpdateTime || !affiliateOrdersModalElement) {
        console.error("Essential initial elements missing for Affiliate Tab!");
        showError("Lỗi: Không thể khởi tạo các thành phần cơ bản của Tab Affiliate.");
        return;
    }
    
    // Gán modal instance (nên làm sau khi check element tồn tại)
    affiliateOrdersModalInstance = new bootstrap.Modal(affiliateOrdersModalElement);
    modalAffiliateOrderListName = document.getElementById('modal-affiliate-order-list-name');
    modalAffiliateOrderListStatus = document.getElementById('modal-affiliate-order-list-status');
    modalAffiliateOrdersTableBody = document.getElementById('affiliate-orders-modal-table-body');
    modalOrderCountInfo = document.getElementById('modal-order-count-info');
    if (!modalAffiliateOrderListName || !modalAffiliateOrderListStatus || !modalAffiliateOrdersTableBody || !modalOrderCountInfo) {
        console.warn("One or more modal elements are missing!"); // Cảnh báo thay vì lỗi nghiêm trọng
    }

    // Gán elements phân trang modal
    modalItemsPerPageSelect = document.getElementById('modal-items-per-page');
    modalPaginationContainer = document.getElementById('modal-pagination-container');
    modalContentTypeFilter = document.getElementById('modal-content-type-filter');
    modalStatusFilter = document.getElementById('modal-status-filter');

    // Kiểm tra elements phân trang modal
    if (!modalItemsPerPageSelect || !modalPaginationContainer) {
        console.warn("Modal pagination elements missing!");
    }

    // Sử dụng setTimeout để trì hoãn việc tìm các elements trong tab pane
    setTimeout(() => {
        console.log("Querying elements inside Affiliate Tab Pane...");
        // Gán các elements nằm bên trong tab pane
        affStatTotal = document.getElementById('aff-stat-total');
        affStatCompleted = document.getElementById('aff-stat-completed');
        affStatProcessing = document.getElementById('aff-stat-processing');
        affStatCanceled = document.getElementById('aff-stat-canceled');
        affTopName = document.getElementById('aff-top-name');
        affTopRevenue = document.getElementById('aff-top-revenue');
        affiliateDetailsTableBody = document.getElementById('affiliate-details-table-body');
        affiliateDetailsTableFooter = document.getElementById('affiliate-details-table-footer');
        affItemsPerPageSelect = document.getElementById('aff-items-per-page');
        affPaginationContainer = document.getElementById('affiliate-pagination');
        affListInfo = document.getElementById('aff-list-info');

        // Kiểm tra lại các elements vừa gán
        if (!affStatTotal || !affStatCompleted || !affStatProcessing || !affStatCanceled || 
            !affTopName || !affTopRevenue || !affiliateDetailsTableBody || 
            !affiliateDetailsTableFooter || !affItemsPerPageSelect || 
            !affPaginationContainer || !affListInfo) {
            console.error("Essential DOM elements MISSING inside Affiliate Tab Pane after timeout!");
            showError("Lỗi: Không thể tìm thấy các thành phần giao diện chi tiết của Tab Affiliate.");
            return; 
        }
        console.log("Successfully found elements inside Affiliate Tab Pane.");

        // --- Chỉ gắn listener và xử lý dữ liệu ban đầu SAU KHI đã tìm thấy elements ---

        // Listener cho dropdown số dòng (cần affItemsPerPageSelect)
        affItemsPerPageSelect.addEventListener('change', (event) => {
            const selectedValue = event.target.value;
            affItemsPerPage = selectedValue === 'all' ? Infinity : parseInt(selectedValue, 10);
            affCurrentPage = 1; 
            renderAffiliateTable(allAffiliateDetails); 
            renderAffiliatePagination(allAffiliateDetails.length);
        });

        // Initial Data Processing (cần affItemsPerPageSelect)
        if (typeof affiliateRawData !== 'undefined' && Array.isArray(affiliateRawData) && affiliateRawData.length > 0 && affiliateFlatpickrInstance && affiliateFlatpickrInstance.selectedDates.length === 2) {
            processAffiliateDateChange(affiliateFlatpickrInstance.selectedDates[0], affiliateFlatpickrInstance.selectedDates[1]);
        } else {
            console.log("Affiliate data not ready or date range not set on init (inside timeout).");
            renderAffiliateTable([]); 
            renderAffiliateTableFooter(null); 
        }

    }, 0); // setTimeout với 0ms delay

    // Phần khởi tạo không phụ thuộc elements bên trong tab (như Flatpickr) có thể đặt ở ngoài setTimeout
    affiliateFlatpickrInstance = flatpickr(affDatePickerInput, {
        mode: "range",
        dateFormat: "Y-m-d",
        locale: "vn",
        defaultDate: [getMonthRange(new Date()).start, getMonthRange(new Date()).end],
        onChange: function(selectedDates, dateStr, instance) {
            if (selectedDates.length === 2) {
                processAffiliateDateChange(selectedDates[0], selectedDates[1]);
            }
        }
    });

    // Setup Preset Buttons
    affPresetButtons.forEach(button => {
        button.addEventListener('click', () => {
            const range = button.getAttribute('data-aff-range');
            const today = new Date();
            let start, end;
            switch(range) {
                case 'today': start = today; end = today; break;
                case 'last7days': start = new Date(); start.setDate(today.getDate() - 6); end = today; break;
                case 'thisMonth': const mr = getMonthRange(today); start = mr.start; end = mr.end; break;
                case 'lastMonth': const lmd = new Date(today.getFullYear(), today.getMonth() - 1, 1); const lmr = getMonthRange(lmd); start = lmr.start; end = lmr.end; break;
                case 'thisYear': const yr = getYearRange(today); start = yr.start; end = yr.end; break;
                default: 
                    console.warn("Unknown affiliate date range preset:", range);
                    return;
            }
            if (affiliateFlatpickrInstance) {
                affiliateFlatpickrInstance.setDate([start, end], true); // Trigger onChange
            }
        });
    });

    // Setup Refresh Button
    if (affRefreshBtn) {
        affRefreshBtn.addEventListener('click', async () => {
            showLoading("Đang làm mới dữ liệu Affiliate...");
            const success = await fetchData(true); // Force refresh all data
            if (success) {
                 // Re-process affiliate data with current date range
                if (affiliateFlatpickrInstance && affiliateFlatpickrInstance.selectedDates.length === 2) {
                    processAffiliateDateChange(affiliateFlatpickrInstance.selectedDates[0], affiliateFlatpickrInstance.selectedDates[1]);
                }
            } else {
                 hideLoading(); // Hide loading if fetch failed
                 showError("Không thể làm mới dữ liệu. Vui lòng thử lại.");
            }
            updateAffiliateLastUpdateTime(); 
        });
    }
    
    updateAffiliateLastUpdateTime(); // Cập nhật lần đầu
    
    console.log("Affiliate Tab Initialized (base setup done).");
}

// ----- DATA PROCESSING (Affiliate Tab) -----

/**
 * Parses the date string from Column AC (assuming DD/MM/YYYY HH:MM:SS format).
 * Returns a Date object or null. Robust parsing.
 */
function parseAffiliateDate(dateString) {
    if (!dateString || typeof dateString !== 'string') return null;

    const dateTimeRegex = /(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(\d{1,2})?:?(\d{1,2})?:?(\d{1,2})?/;
    const match = dateString.match(dateTimeRegex);

    if (match) {
        try {
            const day = parseInt(match[1], 10);
            const month = parseInt(match[2], 10) - 1; // JS months are 0-indexed
            const year = parseInt(match[3], 10);
            
            // Basic validation for date parts
            if (!isNaN(day) && !isNaN(month) && !isNaN(year) && year > 2000 && month >= 0 && month < 12 && day >= 1 && day <= 31) {
                 // Create date object (time part is ignored for filtering)
                const dateObj = new Date(year, month, day);
                // Final validation: check if the created date is valid (e.g., avoids Feb 30th)
                 if (!isNaN(dateObj.getTime()) && dateObj.getFullYear() === year && dateObj.getMonth() === month && dateObj.getDate() === day) {
                    return dateObj;
                }
            }
        } catch (e) {
            console.warn(`Error parsing affiliate date string: "${dateString}"`, e);
            return null;
        }
    }
    // console.warn(`Could not parse affiliate date string: "${dateString}"`);
    return null;
}


/**
 * Determines the 'true' affiliate for each order based on Column T.
 * Filters data by the selected date range using Column AC.
 * @param {Date} startDate
 * @param {Date} endDate
 * @returns {Array<Object>} Filtered and processed affiliate data rows.
 */
function filterAndProcessAffiliateData(startDate, endDate) {
    // Ensure global affiliateRawData is available and is an array
    if (typeof affiliateRawData === 'undefined' || !Array.isArray(affiliateRawData) || affiliateRawData.length === 0) {
         console.warn("affiliateRawData is not available or empty.");
         return [];
    }
    if (!(startDate instanceof Date) || !(endDate instanceof Date)) {
        console.warn("Invalid start or end date provided for affiliate filtering.");
        return [];
    }

    const startOfDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const endOfDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999);

    console.log(`Filtering affiliate data between ${startOfDay.toISOString()} and ${endOfDay.toISOString()}`);
    let dateFilteredCount = 0;
    let groupedCount = 0;
    let processedCount = 0;

    // 1. Filter by Date Range (Column AC - Thời gian đã tạo) and basic validation
    const dateFilteredData = affiliateRawData.filter(row => {
        if (!row || typeof row !== 'object') return false; // Skip invalid rows
        const createdDateStr = row[AFF_THOI_GIAN_DA_TAO]; 
        const createdDate = parseAffiliateDate(createdDateStr);
        row._createdDateObj = createdDate; // Lưu lại ngày đã parse (có thể dùng sau nếu cần)
        const isInRange = createdDate instanceof Date && !isNaN(createdDate) &&
               createdDate >= startOfDay && createdDate <= endOfDay;
        if (isInRange) dateFilteredCount++;
        return isInRange;
    });
    console.log(`Filtered down to ${dateFilteredCount} rows based on CREATION date (AC).`); // Log rõ cột lọc

    // 2. Group by Order ID
    const groupedByOrderId = {};
    dateFilteredData.forEach(row => {
        const orderId = row[AFF_ID_DON_HANG];
        if (!orderId) return; // Bỏ qua nếu thiếu ID đơn hàng
        if (!groupedByOrderId[orderId]) {
            groupedByOrderId[orderId] = [];
            groupedCount++;
        }
        groupedByOrderId[orderId].push(row);
    });
    console.log(`Grouped into ${groupedCount} unique Order IDs.`);

    // 3. Assign True Affiliate and Build Final AGGREGATED List
    const finalProcessedData = [];
    processedCount = 0; // Reset processed count
    for (const orderId in groupedByOrderId) {
        const rowsForOrder = groupedByOrderId[orderId];
        let primaryAffiliateRow = null;
        let trueAffiliateName = null;
        let highestRevenueTRowFallback = null;
        let maxRevenueT = -1;

        // --- Step 3.1: Find the primary row and true affiliate name ---
        for (const row of rowsForOrder) {
            if (!row || typeof row !== 'object' || !row[AFF_TEN_NHA_SANG_TAO]) continue; // Skip invalid rows or rows without affiliate name

            const coSoHHUocTinhStr = row[AFF_CO_SO_HH_UOC_TINH];
            const coSoHHUocTinh = parseRevenueValue(coSoHHUocTinhStr);

            if (!isNaN(coSoHHUocTinh) && coSoHHUocTinh > 0) {
                primaryAffiliateRow = row;
                trueAffiliateName = row[AFF_TEN_NHA_SANG_TAO];
                break; // Found the primary assigned affiliate
            }

            // Track fallback row (highest T or first valid row)
            if (!isNaN(coSoHHUocTinh) && coSoHHUocTinh > maxRevenueT) {
                maxRevenueT = coSoHHUocTinh;
                highestRevenueTRowFallback = row;
            } else if (!highestRevenueTRowFallback) {
                highestRevenueTRowFallback = row; // First valid row as ultimate fallback
            }
        }

        // If no row has T > 0, use the fallback
        if (!primaryAffiliateRow) {
            primaryAffiliateRow = highestRevenueTRowFallback;
            if (primaryAffiliateRow) {
                trueAffiliateName = primaryAffiliateRow[AFF_TEN_NHA_SANG_TAO];
                // console.log(`Order ID ${orderId}: No row with T > 0. Using fallback affiliate: ${trueAffiliateName}`);
            } else {
                console.warn(`Order ID ${orderId}: Could not determine primary affiliate row or name. Skipping.`);
                continue; // Skip this order if no valid row found
            }
        }
        
        if (!trueAffiliateName) {
             console.warn(`Order ID ${orderId}: Could not determine true affiliate name even with fallback. Skipping.`);
             continue;
        }

        // --- Step 3.2: Aggregate commissions W and Z for the true affiliate ---
        let totalCommissionW = 0;
        let totalCommissionZ = 0;

        // Iterate through ALL rows for this orderId
        for (const row of rowsForOrder) {
            // Sum W and Z from *every* row for this order,
            // as the entire order's commission belongs to the 'trueAffiliateName'
            if (row && typeof row === 'object') { // Basic check if row is valid
                const commissionW_row = parseRevenueValue(row[AFF_THANH_TOAN_HH_THUC_TE]);
                const commissionZ_row = parseRevenueValue(row[AFF_THANH_TOAN_HH_QC_UOC_TINH]);

                if (!isNaN(commissionW_row)) {
                    totalCommissionW += commissionW_row;
                }
                if (!isNaN(commissionZ_row)) {
                    totalCommissionZ += commissionZ_row;
                }
            }
        }

        // --- Step 3.3: Create the single representative aggregated object ---
        const aggregatedOrderData = {
            [AFF_ID_DON_HANG]: orderId,
            _affiliateName: trueAffiliateName,
            _status: primaryAffiliateRow[AFF_TRANG_THAI] || 'Không rõ',
            _contentType: primaryAffiliateRow[AFF_LOAI_NOI_DUNG] || '-',
            _revenueT: parseRevenueValue(primaryAffiliateRow[AFF_CO_SO_HH_UOC_TINH]),
            _commissionRateS: primaryAffiliateRow[AFF_TY_LE_HH_TIEU_CHUAN] || '0',
            _commissionRateX: primaryAffiliateRow[AFF_TY_LE_HH_QC] || '0',
            _commissionW: totalCommissionW,
            _commissionZ: totalCommissionZ,
            _totalCommission: totalCommissionW + totalCommissionZ,
            _createdDate: primaryAffiliateRow[AFF_THOI_GIAN_DA_TAO] || '-',
        };

        finalProcessedData.push(aggregatedOrderData);
        processedCount++;
    }
    console.log(`Successfully processed and AGGREGATED affiliate data for ${processedCount} unique orders.`);
    return finalProcessedData;
}

/**
 * Calculates all necessary statistics for the Affiliate Tab.
 * @param {Array<Object>} processedData - Data after filtering and affiliate assignment.
 * @returns {Object} Object containing summary stats, top affiliate, and per-affiliate details.
 */
function calculateAffiliateStats(processedData) {
    const summary = {
        totalOrders: 0,
        completedOrders: 0,
        processingOrders: 0,
        canceledOrders: 0,
        totalRevenueT: 0,      
        completedRevenueT: 0,
        processingRevenueT: 0,
        canceledRevenueT: 0,
        // <<-- THÊM: Tổng hoa hồng W và Z -->>
        totalCommissionW: 0,
        totalCommissionZ: 0,
        totalCommission: 0
    };

    const affiliateDetails = {}; // Using an object for easier access

    processedData.forEach(order => {
        const affiliateName = order._affiliateName;
        const status = order._status;
        const contentType = order._contentType || 'Không xác định'; // Default if undefined
        const revenueT = order._revenueT || 0;
        const commissionW = order._commissionW || 0;
        const commissionZ = order._commissionZ || 0;
        const totalCommission = order._totalCommission || 0;

        // Initialize affiliate if not present
        if (!affiliateDetails[affiliateName]) {
            affiliateDetails[affiliateName] = {
                name: affiliateName,
                totalOrders: 0,
                completedOrders: 0,
                processingOrders: 0,
                canceledOrders: 0,
                totalRevenueT: 0,
                completedRevenueT: 0,
                processingRevenueT: 0,
                totalCommissionW: 0,
                totalCommissionZ: 0,
                totalCommission: 0,
                orders: [],
                contentTypes: {} // For content type breakdown
            };
        }

        const details = affiliateDetails[affiliateName];

        // --- Aggregate overall data for the affiliate ---
        details.totalOrders++;
        details.totalRevenueT += revenueT;
        details.totalCommissionW += commissionW;
        details.totalCommissionZ += commissionZ;
        details.totalCommission += totalCommission;
        details.orders.push(order);

        // --- Aggregate by status ---
        if (status === AFF_COMPLETED_STATUS) {
            details.completedOrders++;
            details.completedRevenueT += revenueT;
        } else if (status === AFF_PROCESSING_STATUS) {
            details.processingOrders++;
            details.processingRevenueT += revenueT;
        } else if (status === AFF_CANCELED_STATUS) {
            details.canceledOrders++;
            details.canceledRevenueT += revenueT;
        }

        // --- Aggregate by content type ---
        if (!details.contentTypes[contentType]) {
            details.contentTypes[contentType] = {
                orders: 0,
                revenue: 0,
                commission: 0
            };
        }
        details.contentTypes[contentType].orders++;
        details.contentTypes[contentType].revenue += revenueT;
        details.contentTypes[contentType].commission += totalCommission;
    });

    // Convert object to array and sort by total revenue
    const sortedAffiliates = Object.values(affiliateDetails).sort((a, b) => b.totalRevenueT - a.totalRevenueT);

    // Calculate overall summary from sorted list
    sortedAffiliates.forEach(details => {
        summary.totalOrders += details.totalOrders;
        summary.completedOrders += details.completedOrders;
        summary.processingOrders += details.processingOrders;
        summary.canceledOrders += details.canceledOrders;
        summary.totalRevenueT += details.totalRevenueT;
        summary.completedRevenueT += details.completedRevenueT;
        summary.processingRevenueT += details.processingRevenueT;
        summary.canceledRevenueT += details.canceledRevenueT || 0;
        summary.totalCommissionW += details.totalCommissionW;
        summary.totalCommissionZ += details.totalCommissionZ;
        summary.totalCommission += details.totalCommission;
    });

    // Determine Top 1 Affiliate
    const topAffiliate = sortedAffiliates.length > 0 ? sortedAffiliates[0] : { name: 'N/A', totalRevenueT: 0 };

    return {
        summary: summary,
        topAffiliate: topAffiliate,
        details: sortedAffiliates 
    };
}


// ----- UI UPDATE FUNCTIONS (Affiliate Tab) -----

function updateAffiliateSummaryCards(summary) {
    if (!summary) return;
    const formatC = typeof formatCurrency === 'function' ? formatCurrency : (val) => `${val}₫`; 

    // Update Counts
    updateText(affStatTotal, summary.totalOrders || 0);
    updateText(affStatCompleted, summary.completedOrders || 0);
    updateText(affStatProcessing, summary.processingOrders || 0);
    updateText(affStatCanceled, summary.canceledOrders || 0);

    // <<-- THÊM: Update Revenue -->>
    const totalRevenueEl = document.getElementById('aff-stat-total-revenue');
    const completedRevenueEl = document.getElementById('aff-stat-completed-revenue');
    const processingRevenueEl = document.getElementById('aff-stat-processing-revenue');
    const canceledRevenueEl = document.getElementById('aff-stat-canceled-revenue');

    updateText(totalRevenueEl, formatC(summary.totalRevenueT || 0));
    updateText(completedRevenueEl, formatC(summary.completedRevenueT || 0));
    updateText(processingRevenueEl, formatC(summary.processingRevenueT || 0));
    updateText(canceledRevenueEl, formatC(summary.canceledRevenueT || 0));
}

function updateTopAffiliateCard(topAff) {
    if (!topAff) return;
    updateText(affTopName, topAff.name || '-');
     // Use the global formatCurrency defined in main.js
    updateText(affTopRevenue, (typeof formatCurrency === 'function' ? formatCurrency(topAff.totalRevenueT || 0) : (topAff.totalRevenueT || 0)), false); // Pass false as it's already formatted
}

/**
 * Render bảng chi tiết Affiliate với phân trang và dòng tổng cộng.
 * @param {Array<Object>} detailsArray - Mảng đầy đủ các chi tiết affiliate.
 */
function renderAffiliateTable(detailsArray) {
    if (!affiliateDetailsTableBody) return;
    affiliateDetailsTableBody.innerHTML = ''; // Clear previous body rows

    allAffiliateDetails = detailsArray; // Store the full dataset

    if (!detailsArray || detailsArray.length === 0) {
        affiliateDetailsTableBody.innerHTML = '<tr><td colspan="10" class="text-center p-5 text-muted">Không có dữ liệu Affiliate trong khoảng thời gian đã chọn.</td></tr>';
        renderAffiliateTableFooter(null);
        renderAffiliatePagination(0);
        return;
    }

    const totalItems = detailsArray.length;
    const startIdx = (affCurrentPage - 1) * affItemsPerPage;
    let endIdx = affCurrentPage * affItemsPerPage;
    if (affItemsPerPage === Infinity) {
        endIdx = totalItems;
    }
    const displayedAffiliates = detailsArray.slice(startIdx, endIdx);

    const formatC = typeof formatCurrency === 'function' ? formatCurrency : (val) => `${val}₫`;
    displayedAffiliates.forEach((aff, index) => {
        const globalIndex = startIdx + index + 1;
        const row = affiliateDetailsTableBody.insertRow();
        row.setAttribute('data-aff-row', aff.name);
        row.innerHTML = `
            <td>${globalIndex}</td>
            <td class="fw-semibold">${aff.name || 'N/A'}</td>
            <td class="text-center"><a href="#" class="aff-order-link" data-aff-name="${aff.name}" data-status="total">${(aff.totalOrders || 0).toLocaleString('vi-VN')}</a></td>
            <td class="text-center"><a href="#" class="aff-order-link text-success" data-aff-name="${aff.name}" data-status="completed">${(aff.completedOrders || 0).toLocaleString('vi-VN')}</a></td>
            <td class="text-center"><a href="#" class="aff-order-link text-info" data-aff-name="${aff.name}" data-status="processing">${(aff.processingOrders || 0).toLocaleString('vi-VN')}</a></td>
            <td class="text-center"><a href="#" class="aff-order-link text-danger" data-aff-name="${aff.name}" data-status="canceled">${(aff.canceledOrders || 0).toLocaleString('vi-VN')}</a></td>
            <td class="text-end">${formatC(aff.totalCommissionW || 0)}</td>
            <td class="text-end">${formatC(aff.totalCommissionZ || 0)}</td>
            <td class="text-end fw-bold">${formatC(aff.totalCommission || 0)}</td>
            <td class="text-center">
                <button class="btn btn-sm btn-outline-primary btn-analyze" data-aff-name="${aff.name}" title="Phân tích chi tiết">
                    <i class="bi bi-bar-chart-line-fill"></i>
                </button>
            </td>
        `;
    });

    // Attach listeners
    affiliateDetailsTableBody.querySelectorAll('.aff-order-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const affName = link.getAttribute('data-aff-name');
            const statusFilter = link.getAttribute('data-status');
            if (affName) {
                displayAffiliateOrderList(affName, statusFilter);
            }
        });
    });

    affiliateDetailsTableBody.querySelectorAll('.btn-analyze').forEach(button => {
        button.addEventListener('click', (e) => {
            const affName = e.currentTarget.getAttribute('data-aff-name');
            toggleAffiliateAnalysis(affName, e.currentTarget);
        });
    });

    renderAffiliateTableFooter(processedAffiliateStats.summary);
    renderAffiliatePagination(totalItems);
}

/**
 * Render dòng tổng cộng (footer) cho bảng chi tiết Affiliate.
 * @param {Object|null} summary - Đối tượng summary từ calculateAffiliateStats hoặc null.
 */
function renderAffiliateTableFooter(summary) {
    if (!affiliateDetailsTableFooter) return;
    affiliateDetailsTableFooter.innerHTML = ''; // Clear previous

    if (!summary) {
        affiliateDetailsTableFooter.innerHTML = '<tr><td colspan="9" class="text-center p-3">...</td></tr>';
        return;
    }

    const formatC = typeof formatCurrency === 'function' ? formatCurrency : (val) => `${val}₫`; 
    const footerRow = affiliateDetailsTableFooter.insertRow();
    footerRow.innerHTML = `
        <td colspan="2" class="text-end"><strong>TỔNG CỘNG:</strong></td>
        <td class="text-center">
            <strong>${(summary.totalOrders || 0).toLocaleString('vi-VN')}</strong>
            <div class="small text-muted">${formatC(summary.totalRevenueT || 0)}</div>
        </td>
        <td class="text-center">
            <strong>${(summary.completedOrders || 0).toLocaleString('vi-VN')}</strong>
            <div class="small text-success">${formatC(summary.completedRevenueT || 0)}</div>
        </td>
        <td class="text-center">
            <strong>${(summary.processingOrders || 0).toLocaleString('vi-VN')}</strong>
            <div class="small text-info">${formatC(summary.processingRevenueT || 0)}</div>
        </td>
        <td class="text-center">
            <strong>${(summary.canceledOrders || 0).toLocaleString('vi-VN')}</strong>
            <div class="small text-danger">${formatC(summary.canceledRevenueT || 0)}</div>
        </td>
        <td class="text-end"><strong>${formatC(summary.totalCommissionW || 0)}</strong></td>
        <td class="text-end"><strong>${formatC(summary.totalCommissionZ || 0)}</strong></td>
        <td class="text-end"><strong>${formatC(summary.grandTotalCommission || 0)}</strong></td>
    `;
}

/**
 * Render các nút phân trang cho bảng Affiliate.
 * @param {number} totalItems - Tổng số lượng affiliate.
 */
function renderAffiliatePagination(totalItems) {
    if (!affPaginationContainer || !affListInfo) return;
    affPaginationContainer.innerHTML = '';
    affListInfo.textContent = '';

    if (totalItems === 0 || affItemsPerPage === Infinity) return; // Không cần phân trang nếu không có item hoặc chọn "Tất cả"

    const totalPages = Math.ceil(totalItems / affItemsPerPage);
    if (totalPages <= 1) return; // Không cần nếu chỉ có 1 trang

    const maxVisiblePages = 5; // Số lượng nút trang tối đa hiển thị
    let startPage, endPage;

    if (totalPages <= maxVisiblePages) {
        startPage = 1;
        endPage = totalPages;
    } else {
        const maxPagesBeforeCurrentPage = Math.floor(maxVisiblePages / 2);
        const maxPagesAfterCurrentPage = Math.ceil(maxVisiblePages / 2) - 1;
        if (affCurrentPage <= maxPagesBeforeCurrentPage) {
            startPage = 1;
            endPage = maxVisiblePages;
        } else if (affCurrentPage + maxPagesAfterCurrentPage >= totalPages) {
            startPage = totalPages - maxVisiblePages + 1;
            endPage = totalPages;
        } else {
            startPage = affCurrentPage - maxPagesBeforeCurrentPage;
            endPage = affCurrentPage + maxPagesAfterCurrentPage;
        }
    }

    // Nút "Previous"
    const prevLi = document.createElement('li');
    prevLi.className = `page-item ${affCurrentPage === 1 ? 'disabled' : ''}`;
    prevLi.innerHTML = `<a class="page-link" href="#" data-page="${affCurrentPage - 1}">Trước</a>`;
    affPaginationContainer.appendChild(prevLi);

    // Nút trang
    if (startPage > 1) {
        const firstLi = document.createElement('li');
        firstLi.className = 'page-item';
        firstLi.innerHTML = `<a class="page-link" href="#" data-page="1">1</a>`;
        affPaginationContainer.appendChild(firstLi);
        if (startPage > 2) {
            const ellipsisLi = document.createElement('li');
            ellipsisLi.className = 'page-item disabled';
            ellipsisLi.innerHTML = `<span class="page-link">...</span>`;
            affPaginationContainer.appendChild(ellipsisLi);
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        const li = document.createElement('li');
        li.className = `page-item ${i === affCurrentPage ? 'active' : ''}`;
        li.innerHTML = `<a class="page-link" href="#" data-page="${i}">${i}</a>`;
        affPaginationContainer.appendChild(li);
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            const ellipsisLi = document.createElement('li');
            ellipsisLi.className = 'page-item disabled';
            ellipsisLi.innerHTML = `<span class="page-link">...</span>`;
            affPaginationContainer.appendChild(ellipsisLi);
        }
        const lastLi = document.createElement('li');
        lastLi.className = 'page-item';
        lastLi.innerHTML = `<a class="page-link" href="#" data-page="${totalPages}">${totalPages}</a>`;
        affPaginationContainer.appendChild(lastLi);
    }

    // Nút "Next"
    const nextLi = document.createElement('li');
    nextLi.className = `page-item ${affCurrentPage === totalPages ? 'disabled' : ''}`;
    nextLi.innerHTML = `<a class="page-link" href="#" data-page="${affCurrentPage + 1}">Sau</a>`;
    affPaginationContainer.appendChild(nextLi);

    // Add event listeners to pagination links
    affPaginationContainer.querySelectorAll('.page-link[data-page]').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = parseInt(link.getAttribute('data-page'));
            if (page !== affCurrentPage && page >= 1 && page <= totalPages) {
                affCurrentPage = page;
                renderAffiliateTable(allAffiliateDetails); // Render lại bảng cho trang mới
                renderAffiliatePagination(totalItems); // Render lại phân trang (để cập nhật active state)
            }
        });
    });
    
    // Update list info
    const startItem = Math.min((affCurrentPage - 1) * affItemsPerPage + 1, totalItems);
    const endItem = Math.min(affCurrentPage * affItemsPerPage, totalItems);
    affListInfo.textContent = `Hiển thị ${startItem} đến ${endItem} trong tổng số ${totalItems} affiliate`;
}

// ----- ORDER LIST DISPLAY (Affiliate Tab) -----

/**
 * Filters and displays the detailed order list for a specific affiliate and status IN A MODAL.
 * @param {string} affiliateName - The name of the affiliate.
 * @param {string} statusFilter - 'total', 'completed', 'processing', or 'canceled'.
 */
function displayAffiliateOrderList(affiliateName, statusFilter) {
    if (!affiliateOrdersModalInstance || !Array.isArray(filteredAffiliateData)) {
        showError("Lỗi: Không thể hiển thị danh sách đơn hàng.");
        return;
    }

    currentModalAffName = affiliateName;
    currentModalStatusFilter = statusFilter;

    const affiliateData = allAffiliateDetails.find(d => d.name === affiliateName);
    if (!affiliateData || !affiliateData.orders) {
        showError(`Không tìm thấy dữ liệu đơn hàng cho affiliate: ${affiliateName}`);
        return;
    }

    let ordersToShow = affiliateData.orders;
    switch (statusFilter) {
        case 'completed':
            ordersToShow = affiliateData.orders.filter(o => o._status === AFF_COMPLETED_STATUS);
            break;
        case 'processing':
            ordersToShow = affiliateData.orders.filter(o => o._status === AFF_PROCESSING_STATUS);
            break;
        case 'canceled':
            ordersToShow = affiliateData.orders.filter(o => o._status === AFF_CANCELED_STATUS);
            break;
    }

    currentModalOrders = ordersToShow; // Store the base list for filtering
    modalCurrentPage = 1;

    // Update modal header
    updateText(modalAffiliateOrderListName, affiliateName || 'Không rõ');
    const statusMap = {
        'completed': { text: 'Đơn hoàn thành', bg: 'bg-success' },
        'processing': { text: 'Đơn đang xử lý', bg: 'bg-info' },
        'canceled': { text: 'Đơn đã hủy', bg: 'bg-danger' },
        'total': { text: 'Tất cả đơn', bg: 'bg-secondary' }
    };
    const statusInfo = statusMap[statusFilter] || statusMap['total'];
    if (modalAffiliateOrderListStatus) {
        modalAffiliateOrderListStatus.textContent = statusInfo.text;
        modalAffiliateOrderListStatus.className = `badge ms-2 ${statusInfo.bg} text-white`;
    }

    // Populate filters and render table for the first time
    populateModalFilters(currentModalOrders);
    applyAndRenderModalFilters();

    affiliateOrdersModalInstance.show();
}

/**
 * Populates the filter dropdowns in the modal based on the current order list.
 * @param {Array<Object>} orders - The list of orders to derive filter options from.
 */
function populateModalFilters(orders) {
    const contentTypeFilter = document.getElementById('modal-content-type-filter');
    const statusFilter = document.getElementById('modal-status-filter');
    if (!contentTypeFilter || !statusFilter) return;

    const contentTypes = [...new Set(orders.map(o => o._contentType || 'Không xác định'))];
    const statuses = [...new Set(orders.map(o => o._status || 'Không rõ'))];

    // Populate Content Type Filter
    contentTypeFilter.innerHTML = '<option value="all" selected>Tất cả loại nội dung</option>';
    contentTypes.sort().forEach(type => {
        contentTypeFilter.innerHTML += `<option value="${type}">${type}</option>`;
    });

    // Populate Status Filter
    statusFilter.innerHTML = '<option value="all" selected>Tất cả trạng thái</option>';
    statuses.sort().forEach(status => {
        statusFilter.innerHTML += `<option value="${status}">${status}</option>`;
    });
}

/**
 * Applies the current filter values and re-renders the modal table and pagination.
 */
function applyAndRenderModalFilters() {
    const contentType = document.getElementById('modal-content-type-filter').value;
    const status = document.getElementById('modal-status-filter').value;

    let filtered = currentModalOrders;

    if (contentType !== 'all') {
        filtered = filtered.filter(o => (o._contentType || 'Không xác định') === contentType);
    }

    if (status !== 'all') {
        filtered = filtered.filter(o => (o._status || 'Không rõ') === status);
    }

    modalCurrentPage = 1; // Reset to first page after filtering
    renderAffiliateOrdersTable(filtered, modalAffiliateOrdersTableBody);
    renderModalPagination(filtered.length);
}

/**
 * Renders the affiliate order list table INSIDE THE MODAL. Adds data-label for mobile view.
 * @param {Array<Object>} orders - Orders to display.
 * @param {HTMLElement} tableBodyElement - The tbody element of the modal's table.
 */
function renderAffiliateOrdersTable(orders, tableBodyElement) {
    if (!tableBodyElement) {
        console.error("Target table body element for modal is missing!");
        return; 
    }
    tableBodyElement.innerHTML = ''; // Clear previous content

    if (!orders || orders.length === 0) {
        tableBodyElement.innerHTML = '<tr><td colspan="11" class="text-center p-4 text-muted">Không có đơn hàng nào phù hợp.</td></tr>';
        return;
    }
    
    const formatC = typeof formatCurrency === 'function' ? formatCurrency : (val) => `${val}₫`; 

    // <<-- Xử lý phân trang cho modal -->>
    const totalModalItems = orders.length;
    const modalStartIdx = (modalCurrentPage - 1) * modalItemsPerPage;
    let modalEndIdx = modalCurrentPage * modalItemsPerPage;
    if (modalItemsPerPage === Infinity) {
        modalEndIdx = totalModalItems;
    }
    const displayedModalOrders = orders.slice(modalStartIdx, modalEndIdx);

    if (displayedModalOrders.length === 0 && totalModalItems > 0) {
        // Trường hợp trang không hợp lệ (ví dụ: trang 3 khi chỉ có 2 trang)
        // Có thể reset về trang 1 hoặc hiển thị thông báo khác
         modalCurrentPage = 1; // Reset về trang 1
         const resetStartIdx = 0;
         const resetEndIdx = Math.min(modalItemsPerPage === Infinity ? totalModalItems : modalItemsPerPage, totalModalItems);
         displayedModalOrders = orders.slice(resetStartIdx, resetEndIdx);
    }

    if (totalModalItems === 0) {
        tableBodyElement.innerHTML = '<tr><td colspan="11" class="text-center p-4 text-muted">Không có đơn hàng nào phù hợp.</td></tr>';
        // Không cần gọi renderModalPagination ở đây vì đã clear ở displayAffiliateOrderList nếu cần
        return;
    }
    
    // <<-- Render các dòng của trang modal hiện tại -->>
    displayedModalOrders.forEach(row => {
        const tableRow = tableBodyElement.insertRow();
        const commissionW = !isNaN(row._commissionW) ? row._commissionW : 0;
        const commissionZ = !isNaN(row._commissionZ) ? row._commissionZ : 0;
        const totalHH = commissionW + commissionZ;
        const revenueT = !isNaN(row._revenueT) ? row._revenueT : 0;
        
        // <<-- SỬA: Định dạng lại ngày tạo đơn -->>
        let formattedCreatedDate = '-';
        if (row._createdDate && typeof row._createdDate === 'string') {
            const datePart = row._createdDate.split(' ')[0]; // Lấy phần DD/MM/YYYY
            // Optional: Thêm kiểm tra định dạng nếu cần
            formattedCreatedDate = datePart;
            // Hoặc dùng cách parse đầy đủ nếu muốn đối tượng Date:
            // const parsedDate = parseAffiliateDate(row._createdDate);
            // formattedCreatedDate = parsedDate ? parsedDate.toLocaleDateString('vi-VN') : '-';
        }
         
        const columns = [
            { label: 'ID Đơn hàng', value: row[AFF_ID_DON_HANG] || '-', align: 'left' },
            { label: 'Ngày tạo đơn', value: formattedCreatedDate, align: 'left' }, // <<-- Dùng ngày đã định dạng
            { label: 'Tên Affiliate', value: row._affiliateName || '-', align: 'left' },
            { label: 'Trạng thái', value: row._status || '-', align: 'left' },
            { label: 'Loại nội dung', value: row._contentType || '-', align: 'left' },
            { label: 'Doanh thu (T)', value: formatC(revenueT), align: 'right' },
            { label: '% HH TN (S)', value: `${row._commissionRateS || '0'}%`, align: 'center' },
            { label: 'HH Tự nhiên (W)', value: formatC(commissionW), align: 'right' },
            { label: '% HH QC (X)', value: `${row._commissionRateX || '0'}%`, align: 'center' },
            { label: 'HH Quảng cáo (Z)', value: formatC(commissionZ), align: 'right' },
            { label: 'Tổng HH', value: formatC(totalHH), align: 'right', bold: true }
        ];

        columns.forEach(col => {
            const cell = tableRow.insertCell();
            cell.textContent = col.value;
            cell.setAttribute('data-label', col.label + ':'); 
            cell.style.textAlign = col.align;
            if (col.bold) {
                cell.style.fontWeight = 'bold';
            }
        });
    });
    
    // <<-- Cập nhật thông tin phân trang modal (số lượng đơn hiển thị) -->>
    if (modalOrderCountInfo) {
        const startItem = Math.min(modalStartIdx + 1, totalModalItems);
        const endItem = Math.min(modalEndIdx, totalModalItems);
        modalOrderCountInfo.textContent = totalModalItems > 0 ? `Hiển thị ${startItem} đến ${endItem} trong tổng số ${totalModalItems} đơn hàng.` : 'Không có đơn hàng nào.';
    }
}

/**
 * Render các nút phân trang cho MODAL danh sách đơn hàng.
 * @param {number} totalModalItems - Tổng số lượng đơn hàng trong modal hiện tại.
 */
function renderModalPagination(totalModalItems) {
    if (!modalPaginationContainer) return;
    modalPaginationContainer.innerHTML = ''; // Clear old buttons

    if (totalModalItems === 0 || modalItemsPerPage === Infinity) return;

    const totalPages = Math.ceil(totalModalItems / modalItemsPerPage);
    if (totalPages <= 1) return;

    const maxVisiblePages = 5; 
    let startPage, endPage;

    // Logic tính startPage, endPage (tương tự renderAffiliatePagination)
    if (totalPages <= maxVisiblePages) {
        startPage = 1;
        endPage = totalPages;
    } else {
        const maxPagesBeforeCurrentPage = Math.floor(maxVisiblePages / 2);
        const maxPagesAfterCurrentPage = Math.ceil(maxVisiblePages / 2) - 1;
        if (modalCurrentPage <= maxPagesBeforeCurrentPage) {
            startPage = 1;
            endPage = maxVisiblePages;
        } else if (modalCurrentPage + maxPagesAfterCurrentPage >= totalPages) {
            startPage = totalPages - maxVisiblePages + 1;
            endPage = totalPages;
        } else {
            startPage = modalCurrentPage - maxPagesBeforeCurrentPage;
            endPage = modalCurrentPage + maxPagesAfterCurrentPage;
        }
    }

    // Nút "Previous"
    const prevLi = document.createElement('li');
    prevLi.className = `page-item ${modalCurrentPage === 1 ? 'disabled' : ''}`;
    prevLi.innerHTML = `<a class="page-link" href="#" data-page="${modalCurrentPage - 1}">Trước</a>`;
    modalPaginationContainer.appendChild(prevLi);

    // Nút trang (bao gồm ellipsis)
    if (startPage > 1) {
        const firstLi = document.createElement('li');
        firstLi.className = 'page-item';
        firstLi.innerHTML = `<a class="page-link" href="#" data-page="1">1</a>`;
        modalPaginationContainer.appendChild(firstLi);
        if (startPage > 2) {
            const ellipsisLi = document.createElement('li');
            ellipsisLi.className = 'page-item disabled';
            ellipsisLi.innerHTML = `<span class="page-link">...</span>`;
            modalPaginationContainer.appendChild(ellipsisLi);
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        const li = document.createElement('li');
        li.className = `page-item ${i === modalCurrentPage ? 'active' : ''}`;
        li.innerHTML = `<a class="page-link" href="#" data-page="${i}">${i}</a>`;
        modalPaginationContainer.appendChild(li);
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            const ellipsisLi = document.createElement('li');
            ellipsisLi.className = 'page-item disabled';
            ellipsisLi.innerHTML = `<span class="page-link">...</span>`;
            modalPaginationContainer.appendChild(ellipsisLi);
        }
        const lastLi = document.createElement('li');
        lastLi.className = 'page-item';
        lastLi.innerHTML = `<a class="page-link" href="#" data-page="${totalPages}">${totalPages}</a>`;
        modalPaginationContainer.appendChild(lastLi);
    }

    // Nút "Next"
    const nextLi = document.createElement('li');
    nextLi.className = `page-item ${modalCurrentPage === totalPages ? 'disabled' : ''}`;
    nextLi.innerHTML = `<a class="page-link" href="#" data-page="${modalCurrentPage + 1}">Sau</a>`;
    modalPaginationContainer.appendChild(nextLi);

    // Gắn listeners cho các nút phân trang của modal
    modalPaginationContainer.querySelectorAll('.page-link[data-page]').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = parseInt(link.getAttribute('data-page'));
            if (page !== modalCurrentPage && page >= 1 && page <= totalPages) {
                modalCurrentPage = page;
                // Render lại chỉ bảng modal và phân trang modal
                renderAffiliateOrdersTable(currentModalOrders, modalAffiliateOrdersTableBody);
                renderModalPagination(totalModalItems);
            }
        });
    });

    if (modalItemsPerPageSelect) {
        modalItemsPerPageSelect.addEventListener('change', (e) => {
            const value = e.target.value;
            modalItemsPerPage = value === 'all' ? Infinity : parseInt(value, 10);
            applyAndRenderModalFilters(); // Re-apply filters and render
        });
    }

    if (modalContentTypeFilter) {
        modalContentTypeFilter.addEventListener('change', applyAndRenderModalFilters);
    }

    if (modalStatusFilter) {
        modalStatusFilter.addEventListener('change', applyAndRenderModalFilters);
    }
}

// ----- MAIN PROCESSING TRIGGER -----

/**
 * Processes data when the date range changes for the Affiliate tab.
 */
function processAffiliateDateChange(startDate, endDate) {
    // Hide previous errors/lists - Không cần ẩn div cũ nữa
    hideError(); 
    // if (affiliateOrderListSection) affiliateOrderListSection.classList.add('hidden');
    
    if (!startDate || !endDate) {
        console.error("Invalid dates passed to processAffiliateDateChange.");
        showError("Ngày bắt đầu hoặc kết thúc không hợp lệ cho tab Affiliate.");
        return;
    }
    
    showLoading("Đang xử lý dữ liệu Affiliate..."); // Use global loading indicator
    
    // Use setTimeout to allow UI to update (show loading) before potentially blocking calculations
    setTimeout(() => {
        try {
            // 1. Filter raw data by date and apply affiliate assignment logic
            console.time("filterAndProcessAffiliateData"); // Start performance timer
            filteredAffiliateData = filterAndProcessAffiliateData(startDate, endDate);
            console.timeEnd("filterAndProcessAffiliateData"); // End performance timer
            console.log(`Affiliate data processing complete. ${filteredAffiliateData.length} assigned order rows.`);

            // 2. Calculate all stats based on the processed data
            console.time("calculateAffiliateStats");
            const stats = calculateAffiliateStats(filteredAffiliateData);
            processedAffiliateStats = stats; // <<-- Lưu stats vào state
            console.timeEnd("calculateAffiliateStats");
            console.log("Affiliate stats calculation complete:", stats);


            // 3. Update UI
            console.time("updateAffiliateUI");
            updateAffiliateSummaryCards(stats.summary);
            updateTopAffiliateCard(stats.topAffiliate);
            // Truyền toàn bộ details vào renderAffiliateTable, nó sẽ tự xử lý phân trang
            renderAffiliateTable(stats.details); 
            // renderAffiliatePagination(stats.details.length); // renderAffiliateTable đã gọi rồi
            console.timeEnd("updateAffiliateUI");

            hideLoading(); // Hide loading indicator
        } catch (error) {
            console.error("Error processing affiliate data:", error.stack); // Log stack trace
            showError(`Lỗi nghiêm trọng khi xử lý dữ liệu Affiliate: ${error.message}`);
            hideLoading();
            // Clear table on error to indicate failure
             if (affiliateDetailsTableBody) {
                affiliateDetailsTableBody.innerHTML = `<tr><td colspan="9" class="text-center p-5 text-danger"><strong>Lỗi:</strong> Không thể xử lý dữ liệu Affiliate.<br><small>${error.message}</small></td></tr>`;
             }
        }
    }, 50); // Small delay
}

// ----- REFRESH FUNCTION (Called on tab switch) -----
function refreshAffiliateData() {
    console.log("Refreshing Affiliate Tab Data...");
    // Re-process data based on the current date picker values
    if (affiliateFlatpickrInstance && affiliateFlatpickrInstance.selectedDates.length === 2) {
        // Only process if data is actually available
        if (typeof affiliateRawData !== 'undefined' && Array.isArray(affiliateRawData)) {
            processAffiliateDateChange(affiliateFlatpickrInstance.selectedDates[0], affiliateFlatpickrInstance.selectedDates[1]);
        } else {
            console.warn("Cannot refresh affiliate data: affiliateRawData not available.");
             // Optionally show a message or clear the table
             if (affiliateDetailsTableBody) {
                affiliateDetailsTableBody.innerHTML = '<tr><td colspan="9" class="text-center p-5 text-muted">Dữ liệu Affiliate chưa sẵn sàng. Vui lòng thử làm mới.</td></tr>';
             }
        }
    } else {
        console.warn("Affiliate date range not selected. Cannot refresh.");
         // Optionally clear the table or show message
         if (affiliateDetailsTableBody) {
             affiliateDetailsTableBody.innerHTML = '<tr><td colspan="9" class="text-center p-5 text-muted">Vui lòng chọn khoảng thời gian.</td></tr>';
         }
    }
     updateAffiliateLastUpdateTime(); // Update time display
}

// Update timestamp display for AFF tab
function updateAffiliateLastUpdateTime() {
    const timestamp = localStorage.getItem('orderDataTimestamp'); // Use the main timestamp from fetch
    const timeString = timestamp ? `Dữ liệu cập nhật: ${new Date(timestamp).toLocaleString('vi-VN')}` : 'Dữ liệu chưa được tải';
    if (affLastUpdateTime) {
        affLastUpdateTime.textContent = timeString;
    }
} 