// ----- TIKTOK MONEY TAB SPECIFIC ----- 

// ----- DOM ELEMENTS (TikTok Money Tab) -----
let tiktokDatePickerInput;
let tiktokPresetButtons;
let tiktokRefreshBtn;
let tiktokVerificationChartCtx;
// Statistic Elements
let elTiktokTotalOrders, elTiktokTotalRevenue;
let elTiktokTotalCanceled, elTiktokCanceledRevenue;
let elTiktokTotalReturned, elTiktokReturnedRevenue;
let elTiktokDaNhanOrders, elTiktokDaNhanRevenue;
// Cost Elements
let elTiktokAffCost, elTiktokPlatformFees, elTiktokShippingCost;
let elTiktokAdDeposit, elTiktokAdTax, elTiktokAdActualCostCard;
let elTiktokSellerShippingCost; // Added for new cost
// New Cost Elements for separated platform fees
let elTiktokPlatformFee9Pct, elTiktokExtraFee2Pct, elTiktokFlashSaleFee1Pct;
// Verification/Financial Elements
let elTiktokUnverifiedCompleted, elTiktokVerifiedOrders, elTiktokTotalPlatformFees;
let elTiktokWithdrawnAmount, elTiktokCurrentBalance, elTiktokVerificationRate;
let elTiktokUnverifiedRevenue, elTiktokVerifiedRevenue; // Added for COD display
let elTiktokWithdrawnInRangeLabel, elTiktokWithdrawnInRange; // Added for new card
let elTiktokFinancialAdCost; // <<-- ID mới cho card tài chính QC

// ----- INITIALIZATION (TikTok Money Tab) -----
function initTiktokMoneyTab() {
    // Assign DOM Elements
    tiktokDatePickerInput = document.getElementById('tiktok-date-range-picker');
    tiktokPresetButtons = document.querySelectorAll('#tiktok-money-tab-pane button[data-tiktok-range]');
    tiktokRefreshBtn = document.getElementById('tiktok-refresh-data-btn');
    tiktokVerificationChartCtx = document.getElementById('tiktok-verification-chart')?.getContext('2d');

    // Stat elements
    elTiktokTotalOrders = document.getElementById('tiktok-total-orders');
    elTiktokTotalRevenue = document.getElementById('tiktok-total-revenue');
    elTiktokTotalCanceled = document.getElementById('tiktok-total-canceled');
    elTiktokCanceledRevenue = document.getElementById('tiktok-canceled-revenue');
    elTiktokTotalReturned = document.getElementById('tiktok-total-returned');
    elTiktokReturnedRevenue = document.getElementById('tiktok-returned-revenue');
    elTiktokDaNhanOrders = document.getElementById('tiktok-da-nhan-orders');
    elTiktokDaNhanRevenue = document.getElementById('tiktok-da-nhan-revenue');
    // Cost elements
    elTiktokAffCost = document.getElementById('tiktok-aff-cost');
    elTiktokPlatformFees = document.getElementById('tiktok-platform-fees');
    elTiktokShippingCost = document.getElementById('tiktok-shipping-cost');
    elTiktokSellerShippingCost = document.getElementById('tiktok-seller-shipping-cost'); // Get new element
    elTiktokAdDeposit = document.getElementById('tiktok-ad-deposit'); // <<-- Gán ID mới
    elTiktokAdTax = document.getElementById('tiktok-ad-tax'); // <<-- Gán ID mới
    elTiktokAdActualCostCard = document.getElementById('tiktok-ad-actual-cost-card'); // <<-- Gán ID mới cho thẻ Thực tế tách riêng
    // New separated platform fees elements
    elTiktokPlatformFee9Pct = document.getElementById('tiktok-platform-fee-9pct');
    elTiktokExtraFee2Pct = document.getElementById('tiktok-extra-fee-2pct');
    elTiktokFlashSaleFee1Pct = document.getElementById('tiktok-flash-sale-fee-1pct');
    // Verification/Financial elements
    elTiktokUnverifiedCompleted = document.getElementById('tiktok-unverified-completed');
    elTiktokVerifiedOrders = document.getElementById('tiktok-verified-orders');
    elTiktokTotalPlatformFees = document.getElementById('tiktok-total-platform-fees');
    elTiktokWithdrawnAmount = document.getElementById('tiktok-withdrawn-amount');
    elTiktokCurrentBalance = document.getElementById('tiktok-current-balance');
    elTiktokVerificationRate = document.getElementById('tiktok-verification-rate');
    // Added elements for verification card revenues
    elTiktokUnverifiedRevenue = document.getElementById('tiktok-unverified-revenue');
    elTiktokVerifiedRevenue = document.getElementById('tiktok-verified-revenue');
    // Added elements for new withdrawal card
    elTiktokWithdrawnInRangeLabel = document.getElementById('tiktok-withdrawn-in-range-label');
    elTiktokWithdrawnInRange = document.getElementById('tiktok-withdrawn-in-range');
    elTiktokFinancialAdCost = document.getElementById('tiktok-financial-ad-cost'); // <<-- Gán ID mới

    if (!tiktokDatePickerInput || !tiktokVerificationChartCtx) {
        return;
    }
    
    // 1. Initialize Flatpickr
    tiktokFlatpickrInstance = flatpickr(tiktokDatePickerInput, {
        mode: "range",
        dateFormat: "Y-m-d",
        locale: "vn",
        defaultDate: [getMonthRange(new Date()).start, getMonthRange(new Date()).end],
        onChange: function(selectedDates, dateStr, instance) {
            if (selectedDates.length === 2) {
                // Use the rawData which should be populated by Overview tab's fetchData
                processTiktokMoneyData(rawData, selectedDates[0], selectedDates[1]);
            }
        }
    });

    // 2. Setup Preset Buttons
    tiktokPresetButtons.forEach(button => {
        button.addEventListener('click', function() {
            const range = this.getAttribute('data-tiktok-range');
            const today = new Date();
            let start, end;
            
            switch(range) {
                case 'today': start = today; end = today; break;
                case 'last7days': start = new Date(); start.setDate(today.getDate() - 6); end = today; break;
                case 'thisMonth': const mr = getMonthRange(today); start = mr.start; end = mr.end; break;
                case 'lastMonth': const lmd = new Date(today.getFullYear(), today.getMonth() - 1, 1); const lmr = getMonthRange(lmd); start = lmr.start; end = lmr.end; break;
                case 'thisYear': const yr = getYearRange(today); start = yr.start; end = yr.end; break;
                default: return;
            }
            
            if (tiktokFlatpickrInstance) {
                tiktokFlatpickrInstance.setDate([start, end], true); // Trigger onChange
            }
        });
    });

    // 3. Setup Refresh Button (Note: This typically should refresh the *source* data first)
    if (tiktokRefreshBtn) {
        tiktokRefreshBtn.addEventListener('click', async function() {
            // Ideally, refresh triggers the main fetchData, then re-processes this tab
            const success = await fetchData(true); // Force refresh shared data
            if (success && tiktokFlatpickrInstance && tiktokFlatpickrInstance.selectedDates.length === 2) {
                processTiktokMoneyData(rawData, tiktokFlatpickrInstance.selectedDates[0], tiktokFlatpickrInstance.selectedDates[1]);
            }
            updateLastUpdateTimeDisplay(); // Update timestamp on both tabs
        });
    }
    
    // 4. Initial Data Load for this tab (using potentially cached/preloaded rawData)
    if (tiktokFlatpickrInstance.selectedDates.length === 2) {
         processTiktokMoneyData(rawData, tiktokFlatpickrInstance.selectedDates[0], tiktokFlatpickrInstance.selectedDates[1]);
    }
}

// ----- DATA PROCESSING & UI UPDATES (TikTok Money Tab) -----

/**
 * Processes data specifically for the TikTok Money tab based on the selected date range.
 * Uses the global `rawData` variable.
 * @param {Array<Object>} currentRawData - The global raw data array.
 * @param {Date} startDate - The start date of the filter range.
 * @param {Date} endDate - The end date of the filter range.
 */
function processTiktokMoneyData(currentRawData, startDate, endDate) {
    if (!currentRawData || currentRawData.length === 0) {
        updateTiktokMoneyUI({}); // Pass empty object to reset
        updateVerificationChart(0, 0);
        return;
    }

    if (!(startDate instanceof Date) || !(endDate instanceof Date)) {
        return;
    }
    const startOfDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999);

    // Define column names (consider making these constants)
    const idCol = 'ID';
    const statusColKey = 'Trạng thái';
    const dateColH = 'Ngày tạo đơn';                 // Cột H
    const dateColK = 'Ngày giờ đẩy đơn sang đvvc';      // Cột K
    const revenueColN = 'Doanh thu chưa trừ phí sàn'; // Cột N
    const revenueColO = 'Tiền thanh toán thực tế';   // Cột O
    const netRevenueColKey = 'tiền thực nhận'; // Cột AA
    const shippingFeeColKeys = ['tiền spf ship', 'Phí ship', 'Phí vận chuyển']; // Cột U
    const affFeeColKeys = ['phí aff', 'Phí AFF', 'Hoa hồng', 'Phí hoa hồng']; // Cột S
    const platformFeeColKeys = ['tiền phí 8%', 'Phí sàn', 'phí xtra', 'phí flash sale']; // Cột X, Y, Z
    const verificationColKeys = ['Tình trạng đối soát', 'Thẻ', 'Đối soát']; // Cột L?
    const withdrawnAmountPlaceholder = 8500000; 
    const excludedStatuses = ['mới', 'đã thu tiền']; // Statuses to exclude from the first card count
    const withdrawalDateKey = 'NgayRut'; // Key for withdrawal date from Apps Script (adjust if different)
    const withdrawalAmountKey = 'SoTienRut'; // Key for withdrawal amount from Apps Script (adjust if different)
    const sellerShippingFeeColKeys = [
        'tiền ship shop chịu', 
        'Tiền ship shop chịu', 
        'Phí ship shop chịu',
        'Phí vận chuyển shop chịu',
        'Tiền VC Shop chịu',
        'Phí VC shop chịu'
    ]; // KEY CHO CỘT AB (Xác nhận lại nếu cần)
    
    // New keys for extended columns (AE, AF, AG)
    const platformFee9PctKey = ['Phí 9% thực tế', 'Phí sàn 9%']; // Cột AE
    const extraFee2PctKey = ['phí xtra', 'Phí xtra 2%']; // Cột AF
    const flashSaleFee1PctKey = ['phí flash sale', 'Phí flash sale 1%']; // Cột AG

    // Helper to get value, checking multiple keys (case-insensitive, trimming spaces)
    const getVal = (row, keys, defaultValue = undefined) => {
        if (!row) return defaultValue;
        if (!Array.isArray(keys)) keys = [keys];
        
        // 1. Tìm kiếm chính xác (không phân biệt hoa thường, bỏ khoảng trắng)
        const rowKeys = Object.keys(row); 
        for (const key of keys) {
            const normKey = String(key).trim().toLowerCase();
            // Tìm key trong row khớp không phân biệt hoa thường
            const foundRowKey = rowKeys.find(k => String(k).trim().toLowerCase() === normKey);
            
            if (foundRowKey) { // Nếu tìm thấy key khớp
                 const cellValue = row[foundRowKey];
                 // Trả về giá trị nếu nó không null và không phải chuỗi rỗng
                 if (cellValue !== null && String(cellValue).trim() !== '') {
                    return cellValue;
                 }
                 // Nếu giá trị là null hoặc chuỗi rỗng, tiếp tục vòng lặp tìm key khác
            }
        }
        
        // 2. Nếu không tìm thấy key nào khớp và có giá trị hợp lệ, trả về defaultValue
        // console.warn(`Key not found or value empty for keys: [${keys.join(', ')}] in row:`, row); // Bỏ comment nếu muốn debug
        return defaultValue;
    };
    
    // --- Initialize Statistics Object --- 
    let stats = {
        totalOrders: 0,           // Specifically for the first card
        totalRevenue: 0,          // Revenue accompanying the first card (Col O/N based)
        canceledOrders: 0,
        canceledRevenue: 0,       // Revenue from canceled orders (uses Col O logic)
        returnedOrders: 0,
        returnedRevenue: 0,       // Revenue from returned orders (uses Col O logic)
        netRevenue: 0,            // Sum of netRevenueColKey (Col AA) for financial calculations (e.g., balance)
        daNhanOrders: 0,          // Count for the green card ('Đã nhận' status, Col K date)
        daNhanRevenue: 0,         // Revenue for the green card (Col N revenue, 'Đã nhận' status, Col K date)
        affCost: 0,
        platformFees: 0,          // Sum of platformFeeColKeys
        // New separated platform fees
        platformFee9Pct: 0,       // Phí sàn 9% (Cột AE)
        extraFee2Pct: 0,          // Phí xtra 2% (Cột AF)
        flashSaleFee1Pct: 0,      // Phí flash sale 1% (Cột AG)
        shippingCost: 0,          // Sum of shippingFeeColKeys
        sellerShippingCost: 0,    // Chi phí vận chuyển shop chịu (Col AB)
        adDeposit: 0,             // Tổng nộp QC (Cột D rutve)
        adTax: 0,                 // Thuế QC (Cột E rutve)
        adActualCost: 0,          // Chi phí QC thực tế (Cột F rutve)
        unverifiedCompleted: 0,   // Count based on 'Đã nhận' & Empty Col AA
        verifiedOrders: 0,        // Count based on 'Đã nhận' & Non-Empty Col AA
        unverifiedCompletedRevenue: 0, // COD (Col N) for unverified orders
        verifiedOrdersRevenue: 0,     // COD (Col N) for verified orders
        totalPlatformFees: 0,     
        withdrawnAmountInRange: 0, // Total withdrawn in selected date range
        totalWithdrawalsAllTime: 0, // Total withdrawn across all data
        totalNetRevenueAllTime: 0, // Total Col AA across all data
        currentBalance: 0,        
        netRevenueDaNhanInRange: 0 
    };
    
    // --- Pre-calculate Total Net Revenue (Col AA) across ALL rawData --- 
    currentRawData.forEach(row => {
        const netRevenueAll = parseRevenueValue(String(getVal(row, netRevenueColKey, '0'))); 
        if (!isNaN(netRevenueAll)) stats.totalNetRevenueAllTime += netRevenueAll;
    });

    // --- Calculate Total Withdrawn Amount (In Range and All Time) --- 
    let totalWithdrawalsInRange = 0;
    let totalWithdrawalsAllTime = 0;
    let totalAdDepositInRange = 0;
    let totalAdTaxInRange = 0;
    let totalAdActualCostInRange = 0;
    const withdrawalStartDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const withdrawalEndDate = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999);

    // --- Process rutveData (Withdrawals and Ad Costs) ---
    (rutveData || []).forEach((entry, index) => {
        // Xác định các key có thể có cho từng cột (từ header hoặc tên mặc định)
        const withdrawDateKey = Object.keys(entry).find(k => k.trim().toLowerCase() === 'ngày rút tiền' || k.trim().toLowerCase() === 'ngayrut') || 'NgayRut';
        const withdrawAmountKey = Object.keys(entry).find(k => k.trim().toLowerCase() === 'số tiền rút' || k.trim().toLowerCase() === 'sotienrut') || 'SoTienRut';
        const depositDateKey = Object.keys(entry).find(k => k.trim().toLowerCase() === 'ngày nộp tiền' || k.trim().toLowerCase() === 'ngaynop') || 'NgayNop';
        const depositAmountKey = Object.keys(entry).find(k => k.trim().toLowerCase() === 'số tiền nộp' || k.trim().toLowerCase() === 'sotiennop') || 'SoTienNop';
        const taxAmountKey = Object.keys(entry).find(k => k.trim().toLowerCase() === 'tổng số tiền thuế' || k.trim().toLowerCase() === 'tongthue') || 'TongThue'; // <<-- Key cho cột E
        const actualAdCostKey = Object.keys(entry).find(k => k.trim().toLowerCase() === 'tổng phụ' || k.trim().toLowerCase() === 'tongphu') || 'TongPhu'; // <<-- Key cho cột F

        // Process Withdrawals
        const dateStr = entry[withdrawDateKey]; 
        const amountStr = entry[withdrawAmountKey]; 
        let withdrawalDate = null;
        if (dateStr) {
            withdrawalDate = parseVietnameseDate(String(dateStr)); 
        }
        const withdrawalAmount = parseRevenueValue(String(amountStr || '0'));

        if (!isNaN(withdrawalAmount)) {
            // Add to all-time total regardless of date
            totalWithdrawalsAllTime += withdrawalAmount;
            
            // Check if withdrawal date is within selected date range
            if (withdrawalDate instanceof Date && !isNaN(withdrawalDate) && 
                withdrawalDate >= withdrawalStartDate && withdrawalDate <= withdrawalEndDate) {
                totalWithdrawalsInRange += withdrawalAmount;
            }
        }
        
        // Process Ad Costs (Deposits)
        const depositDateStr = entry[depositDateKey];
        const depositAmountStr = entry[depositAmountKey];
        const taxAmountStr = entry[taxAmountKey]; // <<-- Lấy giá trị cột E
        const actualAdCostStr = entry[actualAdCostKey]; // <<-- Lấy giá trị cột F
        
        let depositDate = null;
        if (depositDateStr) {
             // <<-- Sửa: Xử lý cả định dạng YYYY-MM-DD -->>
             if (String(depositDateStr).includes('-')) { 
                 depositDate = parseIsoDate(String(depositDateStr));
             } else {
                 depositDate = parseVietnameseDate(String(depositDateStr));
             }
        }
        const depositAmount = parseRevenueValue(String(depositAmountStr || '0'));
        const taxAmount = parseRevenueValue(String(taxAmountStr || '0')); // <<-- Parse cột E
        const actualAdCost = parseRevenueValue(String(actualAdCostStr || '0')); // <<-- Parse cột F

        // Cộng dồn chi phí QC nếu ngày nộp nằm trong khoảng lọc
        if (depositDate instanceof Date && !isNaN(depositDate) &&
            depositDate >= withdrawalStartDate && depositDate <= withdrawalEndDate) {
             if (!isNaN(depositAmount)) {
                 totalAdDepositInRange += depositAmount; // <<-- Cộng dồn cột D
             }
             if (!isNaN(taxAmount)) {
                 totalAdTaxInRange += taxAmount; // <<-- Cộng dồn cột E
             }
             if (!isNaN(actualAdCost)) {
                 totalAdActualCostInRange += actualAdCost; // <<-- Cộng dồn cột F
             }
        }
    });
    stats.withdrawnAmountInRange = totalWithdrawalsInRange;
    stats.totalWithdrawalsAllTime = totalWithdrawalsAllTime;
    stats.adDeposit = totalAdDepositInRange; // <<-- Gán tổng nộp QC
    stats.adTax = totalAdTaxInRange; // <<-- Gán tổng thuế QC
    stats.adActualCost = totalAdActualCostInRange; // <<-- Gán tổng thực tế QC

    // --- Loop through ALL raw data for date-filtered order stats --- 
    let totalNetRevenueDaNhanInRange = 0; 
    currentRawData.forEach(row => {
        // Ensure status is trimmed and lowercased for reliable matching
        const status = String(getVal(row, statusColKey, '')).trim().toLowerCase();
        const dateColHStr = getVal(row, [dateColH, 'Thời gian', 'Ngày đặt'], null);
        let dateObjForOtherCalcs = null;
        if (dateColHStr) {
            if (dateColHStr instanceof Date && !isNaN(dateColHStr)) {
                dateObjForOtherCalcs = dateColHStr;
            } else {
                // Robust date parsing for Col H (accepts multiple formats)
                let formattedDateStr = String(dateColHStr).trim();
                // Try DD/MM/YYYY
                let parsed = parseVietnameseDate(formattedDateStr);
                if (!(parsed instanceof Date) || isNaN(parsed)) {
                    // Try YYYY-MM-DD
                    const isoMatch = formattedDateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
                    if (isoMatch) {
                        parsed = new Date(parseInt(isoMatch[1]), parseInt(isoMatch[2]) - 1, parseInt(isoMatch[3]));
                    }
                }
                dateObjForOtherCalcs = parsed;
            }
        }
        const isDateInRangeForOtherCalcs = dateObjForOtherCalcs instanceof Date && !isNaN(dateObjForOtherCalcs) && dateObjForOtherCalcs >= startOfDay && dateObjForOtherCalcs <= endOfDay;

        // Perform calculations if the date (using Col H) is in range
        if (isDateInRangeForOtherCalcs) {
            const revenueFromColO = parseRevenueValue(String(getVal(row, revenueColO, '0'))); 
            const netRevenueItem = parseRevenueValue(String(getVal(row, netRevenueColKey, '0'))); // Col AA

            // Categorize for Canceled (Based on Col H date)
            const orderId = getVal(row, idCol, 'UNKNOWN_ID');
            const rawDate = dateColHStr;
            const parsedDate = dateObjForOtherCalcs;
            if (status.includes('huỷ')) {
                stats.canceledOrders++;
                stats.canceledRevenue += revenueFromColO;
            } else if (!excludedStatuses.includes(status) && status !== 'đã nhận') { 
                // Calculate Net Revenue (Col AA) for valid orders NOT 'đã nhận' (Based on Col H date)
                // These orders contribute to balance but not to the verification cards 
                stats.netRevenue += netRevenueItem; 
            }
        }
        
        // Xử lý đơn hoàn, chỉ sử dụng cột K (ngày đẩy đơn sang ĐVVC)
        const isHoanStatus = status.includes('hoàn') || status.includes('trả hàng');
        if (isHoanStatus) {
            // Chỉ kiểm tra cột K
            const dateKStr = getVal(row, dateColK);
            let dateKObj = null;
            
            if (dateKStr) {
                if (dateKStr instanceof Date && !isNaN(dateKStr)) {
                    dateKObj = dateKStr;
                } else {
                    const formattedKStr = formatDateFromTiktokFormat(String(dateKStr)); // Gets YYYY-MM-DD
                    if (formattedKStr) {
                        const parts = formattedKStr.split('-');
                        if (parts.length === 3) {
                            dateKObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                        }
                    }
                }
            }
            
            // Đơn hoàn hợp lệ nếu cột K nằm trong khoảng ngày
            const isKDateInRange = dateKObj instanceof Date && !isNaN(dateKObj) && 
                                  dateKObj >= startOfDay && dateKObj <= endOfDay;
            
            if (isKDateInRange) {
                const revenueFromColO = parseRevenueValue(String(getVal(row, revenueColO, '0')));
                stats.returnedOrders++;
                stats.returnedRevenue += revenueFromColO;
            }
        }
        
        // --- Logic for the FIRST Card (Tổng số đơn & Doanh thu đi kèm) --- 
        const isExcludedForFirstCard = excludedStatuses.includes(status);
        let dateColForFirstCard = dateColK; // Default to Col K
        let revenueColForFirstCard = revenueColN; // Default to Col N

        if (status.includes('hoàn')) {
            dateColForFirstCard = dateColH;
            revenueColForFirstCard = revenueColO;
        }

        const dateStrToParse = getVal(row, dateColForFirstCard);
        let dateObj = null;
        if (dateStrToParse) {
            if (dateStrToParse instanceof Date && !isNaN(dateStrToParse)) {
                 dateObj = dateStrToParse;
            } else {
                // Handle formats like "HH:MM DD/MM/YYYY" or "DD/MM/YYYY"
                const formattedDateStr = formatDateFromTiktokFormat(String(dateStrToParse)); // Gets YYYY-MM-DD
                if (formattedDateStr) {
                    const parts = formattedDateStr.split('-');
                    if (parts.length === 3) {
                       dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                    }
                }
            }
        }

        const isDateInRange = dateObj instanceof Date && !isNaN(dateObj) && dateObj >= startOfDay && dateObj <= endOfDay;

        if (!isExcludedForFirstCard && isDateInRange) {
            // This order counts towards the first card
            stats.totalOrders++;
            
            const revenueVal = parseRevenueValue(String(getVal(row, revenueColForFirstCard, '0')));
            stats.totalRevenue += revenueVal;
        }
        
        // --- Logic for GREEN Card ('Đã nhận'), COSTS, and VERIFICATION (Based on Col K Date & Col AA) --- 
        if (status === 'đã nhận') {
            const dateColKStr = getVal(row, dateColK);
            let dateColKObj = null;
            if (dateColKStr) {
                if (dateColKStr instanceof Date && !isNaN(dateColKStr)) {
                     dateColKObj = dateColKStr;
                } else {
                    const formattedDateStr = formatDateFromTiktokFormat(String(dateColKStr)); // Gets YYYY-MM-DD
                    if (formattedDateStr) {
                        const parts = formattedDateStr.split('-');
                        if (parts.length === 3) {
                           dateColKObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                        }
                    }
                }
            }
            
            const isDateKInRange = dateColKObj instanceof Date && !isNaN(dateColKObj) && dateColKObj >= startOfDay && dateColKObj <= endOfDay;
            
            if (isDateKInRange) {
                // Accumulate for the green card (Col N Revenue)
                const revenueColNVal = parseRevenueValue(String(getVal(row, revenueColN, '0')));
                stats.daNhanOrders++;
                stats.daNhanRevenue += revenueColNVal;

                // Calculate Costs (AFF-S, Shipping-U, Platform-X,Y,Z)
                const affFeeItem = parseRevenueValue(String(getVal(row, affFeeColKeys, '0'))); // Col S
                const shippingFeeItem = parseRevenueValue(String(getVal(row, shippingFeeColKeys, '0'))); // Col U
                
                // --- Xử lý Cột AB (Phí VC Shop chịu) --- 
                const rawSellerShippingFee = getVal(row, sellerShippingFeeColKeys, '0'); // Lấy giá trị thô, default là '0' thay vì 'NOT_FOUND'
                const sellerShippingFeeValue = Math.abs(parseRevenueValue(String(rawSellerShippingFee))); // Chuyển đổi thành số dương
                // --------------------------------------
                
                // --- XỬ LÝ CÁC PHÍ SÀN TÁCH BIỆT (AE, AF, AG) ---
                // Lấy và chuyển đổi phí sàn 9% từ cột AE
                const rawPlatformFee9Pct = getVal(row, platformFee9PctKey, '0');
                const platformFee9PctValue = Math.abs(parseRevenueValue(String(rawPlatformFee9Pct))); // Chuyển đổi thành số dương
                
                // Lấy và chuyển đổi phí xtra 2% từ cột AF
                const rawExtraFee2Pct = getVal(row, extraFee2PctKey, '0');
                const extraFee2PctValue = Math.abs(parseRevenueValue(String(rawExtraFee2Pct))); // Chuyển đổi thành số dương
                
                // Lấy và chuyển đổi phí flash sale 1% từ cột AG
                const rawFlashSaleFee1Pct = getVal(row, flashSaleFee1PctKey, '0');
                const flashSaleFee1PctValue = Math.abs(parseRevenueValue(String(rawFlashSaleFee1Pct))); // Chuyển đổi thành số dương
                
                // Calculate Total Platform Fee (phí cũ: X + Y + Z)
                const feeX = parseRevenueValue(String(getVal(row, ['tiền phí 8%', 'Phí sàn'], '0'))); // Col X
                const feeY = parseRevenueValue(String(getVal(row, 'phí xtra', '0')));           // Col Y
                const feeZ = parseRevenueValue(String(getVal(row, 'phí flash sale', '0')));     // Col Z
                const totalPlatformFeeForItem = feeX + feeY + feeZ;
                
                // Cộng dồn chi phí (chỉ cộng nếu là số hợp lệ)
                if (!isNaN(affFeeItem)) stats.affCost += affFeeItem;
                if (!isNaN(totalPlatformFeeForItem)) stats.platformFees += totalPlatformFeeForItem; 
                if (!isNaN(shippingFeeItem)) stats.shippingCost += shippingFeeItem; 
                if (!isNaN(sellerShippingFeeValue)) { // Kiểm tra giá trị số đã được chuyển đổi
                    stats.sellerShippingCost += sellerShippingFeeValue; // Đã dùng giá trị dương để cộng dồn
                }
                
                // Cộng dồn các phí sàn tách biệt
                if (!isNaN(platformFee9PctValue)) stats.platformFee9Pct += platformFee9PctValue;
                if (!isNaN(extraFee2PctValue)) stats.extraFee2Pct += extraFee2PctValue;
                if (!isNaN(flashSaleFee1PctValue)) stats.flashSaleFee1Pct += flashSaleFee1PctValue;
                
                // Accumulate Net Revenue (Col AA) for 'đã nhận' orders IN RANGE
                const netRevenueItem = parseRevenueValue(String(getVal(row, netRevenueColKey, '0'))); // Col AA
                if(!isNaN(netRevenueItem)) {
                    totalNetRevenueDaNhanInRange += netRevenueItem; 
                }
                
                // --- NEW Verification Logic: Check Col AA ('tiền thực nhận') --- 
                const netRevenueStr = String(getVal(row, netRevenueColKey, '')).trim(); // Get value from Col AA as string
                const isNetRevenueEmpty = netRevenueStr === '' || netRevenueStr === '0' || netRevenueStr === '0₫'; // Define empty criteria
                
                if (isNetRevenueEmpty) {
                    // Treat as UNVERIFIED
                    stats.unverifiedCompleted++;
                    stats.unverifiedCompletedRevenue += revenueColNVal; // Vẫn giữ Col N cho đơn chưa đối soát
                } else {
                    // Treat as VERIFIED
                    stats.verifiedOrders++;
                    stats.verifiedOrdersRevenue += netRevenueItem; // Sử dụng Col AA cho đơn đã đối soát
                }
            }
        }
    }); // End forEach loop
    stats.netRevenueDaNhanInRange = totalNetRevenueDaNhanInRange;

    // --- Final Calculations --- 
    stats.totalPlatformFees = stats.affCost + stats.shippingCost + stats.platformFee9Pct + stats.extraFee2Pct + stats.flashSaleFee1Pct + stats.sellerShippingCost; 
    // Calculate balance using: Total Col AA All Time - Total Withdrawals All Time
    stats.currentBalance = stats.totalNetRevenueAllTime - stats.totalWithdrawalsAllTime;

    // Update the UI with the calculated stats
    updateTiktokMoneyUI(stats, startDate, endDate);
    
    // Update verification chart
    updateVerificationChart(stats.verifiedOrders, stats.unverifiedCompleted);
}


/**
 * Updates all UI elements in the TikTok Money tab with the given data.
 * @param {Object} data - The calculated statistics.
 * @param {Date} startDate - The start date of the filter range.
 * @param {Date} endDate - The end date of the filter range.
 */
function updateTiktokMoneyUI(data, startDate, endDate) {
    // Helper to update element text content, defaulting to '0' or '0₫' if data is missing/NaN
    const updateText = (element, value, isCurrency = false) => {
        if (!element) {
            // console.warn(`Attempted to update non-existent element with value: ${value}`); // Thêm log nếu cần debug
            return;
        }
        let displayValue = '0';
        // Chuyển đổi giá trị 0 thành '0₫' nếu là tiền tệ
        if (isCurrency && (value === 0 || value === '0')) {
             displayValue = '0₫';
        } else if (typeof value === 'number' && !isNaN(value)) {
            displayValue = isCurrency ? formatCurrency(value) : value.toLocaleString('vi-VN');
        } else if (isCurrency && (value === undefined || value === null || (typeof value === 'number' && isNaN(value)))) { // Improved check
            displayValue = '0₫';
        } else if (!isCurrency && (value === undefined || value === null || value === '')) { // Handle non-currency undefined/null/empty
             displayValue = '0';
        } else {
             displayValue = String(value); // Handle strings or other types
        }
        
        // Thêm log để kiểm tra giá trị trước khi cập nhật
        // console.log(`Updating element ${element.id}: Value=${value}, Display=${displayValue}`);
        
        element.textContent = displayValue;
    };

    // Main Stats
    updateText(elTiktokTotalOrders, data.totalOrders);
    updateText(elTiktokTotalRevenue, data.totalRevenue, true);
    updateText(elTiktokTotalCanceled, data.canceledOrders);
    updateText(elTiktokCanceledRevenue, data.canceledRevenue, true);
    updateText(elTiktokTotalReturned, data.returnedOrders);
    updateText(elTiktokReturnedRevenue, data.returnedRevenue, true);
    // Green Card - 'Đã nhận' Specific
    updateText(elTiktokDaNhanOrders, data.daNhanOrders);
    updateText(elTiktokDaNhanRevenue, data.daNhanRevenue, true);
    
    // Cập nhật bản sao của thông tin "Đã nhận" cho thẻ Tổng doanh thu
    updateText(document.getElementById('tiktok-da-nhan-revenue-copy'), data.daNhanRevenue, true);
    updateText(document.getElementById('tiktok-da-nhan-orders-copy'), data.daNhanOrders);

    // Costs
    updateText(elTiktokAffCost, data.affCost, true);
    updateText(elTiktokPlatformFees, data.platformFees, true);
    updateText(elTiktokShippingCost, data.shippingCost, true);
    updateText(elTiktokSellerShippingCost, data.sellerShippingCost, true);
    updateText(elTiktokAdDeposit, data.adDeposit, true);
    updateText(elTiktokAdTax, data.adTax, true);
    updateText(elTiktokAdActualCostCard, data.adActualCost, true);
    
    // New separated platform fees
    updateText(elTiktokPlatformFee9Pct, data.platformFee9Pct, true);
    updateText(elTiktokExtraFee2Pct, data.extraFee2Pct, true);
    updateText(elTiktokFlashSaleFee1Pct, data.flashSaleFee1Pct, true);

    // Verification & Financial (Updated)
    updateText(elTiktokUnverifiedCompleted, data.unverifiedCompleted);
    updateText(elTiktokUnverifiedRevenue, data.unverifiedCompletedRevenue, true); 
    updateText(elTiktokVerifiedOrders, data.verifiedOrders);
    updateText(elTiktokVerifiedRevenue, data.verifiedOrdersRevenue, true); 
    updateText(elTiktokTotalPlatformFees, data.totalPlatformFees, true);
    
    // Update Withdrawn Amount card with ALL TIME total
    updateText(elTiktokWithdrawnAmount, data.totalWithdrawalsAllTime, true); 
    
    // Update new card for Withdrawals IN RANGE
    updateText(elTiktokWithdrawnInRange, data.withdrawnAmountInRange, true); 
    // Update label for the new card
    if (elTiktokWithdrawnInRangeLabel && startDate && endDate) {
        const startStr = startDate.toLocaleDateString('vi-VN');
        const endStr = endDate.toLocaleDateString('vi-VN');
        if (startStr === endStr) {
             elTiktokWithdrawnInRangeLabel.textContent = `Đã rút (${startStr}):`;
        } else {
             elTiktokWithdrawnInRangeLabel.textContent = `Đã rút (${startStr} - ${endStr}):`;
        }
    } else if (elTiktokWithdrawnInRangeLabel) {
        elTiktokWithdrawnInRangeLabel.textContent = 'Đã rút (theo bộ lọc):'; // Default
    }
    
    // Update Current Balance with the new calculation
    updateText(elTiktokCurrentBalance, data.currentBalance, true);
    
    // Verification Rate Percentage (Uses the new counts)
    if (elTiktokVerificationRate) {
        const totalVerifiable = (data.verifiedOrders || 0) + (data.unverifiedCompleted || 0);
        const rate = totalVerifiable > 0 ? Math.round(((data.verifiedOrders || 0) / totalVerifiable) * 100) : 0;
        elTiktokVerificationRate.textContent = `${rate}%`;
    }

    // <<-- Cập nhật thẻ chi phí QC trong card tài chính -->>
    // Đảm bảo element tồn tại và giá trị hợp lệ trước khi cập nhật
    if(elTiktokFinancialAdCost && typeof data.adActualCost === 'number' && !isNaN(data.adActualCost)){
        updateText(elTiktokFinancialAdCost, data.adActualCost, true); 
    } else if (elTiktokFinancialAdCost) {
        updateText(elTiktokFinancialAdCost, 0, true); // Hiển thị 0đ nếu không có dữ liệu
        // console.warn("elTiktokFinancialAdCost found, but data.adActualCost is invalid:", data.adActualCost);
    }
}


/**
 * Updates or creates the verification doughnut chart.
 * @param {number} verifiedCount - Number of verified orders.
 * @param {number} unverifiedCount - Number of unverified (but completable) orders.
 */
function updateVerificationChart(verifiedCount = 0, unverifiedCount = 0) {
    if (!tiktokVerificationChartCtx) {
        return;
    }
    
    const data = {
        labels: ['Đã đối soát', 'Chưa đối soát'],
        datasets: [{
            data: [verifiedCount, unverifiedCount],
            backgroundColor: ['#0acf97', '#eef2f7'], // Success color and light grey
            borderWidth: 0,
            hoverOffset: 4
        }]
    };
    
    const options = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '75%',
        plugins: {
            legend: {
                display: false
            },
            tooltip: {
                enabled: true,
                callbacks: {
                    label: function(context) {
                        const total = verifiedCount + unverifiedCount;
                        const value = context.raw || 0;
                        const percent = total > 0 ? Math.round((value / total) * 100) : 0;
                        return ` ${context.label}: ${value.toLocaleString('vi-VN')} (${percent}%)`;
                    }
                }
            }
        },
        animation: {
            animateRotate: true,
            animateScale: true
        }
    };

    // Destroy previous instance if it exists
    if (verificationChartInstance) {
        verificationChartInstance.destroy();
    }

    // Create new chart instance
    verificationChartInstance = new Chart(tiktokVerificationChartCtx, {
        type: 'doughnut',
        data: data,
        options: options
    });
}

/**
 * Function to be called when the TikTok Money tab is shown.
 * Refreshes the data display based on the current date range.
 */
function refreshTiktokMoneyData() {
    if (tiktokFlatpickrInstance && tiktokFlatpickrInstance.selectedDates.length === 2) {
        processTiktokMoneyData(rawData, tiktokFlatpickrInstance.selectedDates[0], tiktokFlatpickrInstance.selectedDates[1]);
    }
}

// Helper function to parse Vietnamese dates (DD/MM/YYYY) - Add if not already present
function parseVietnameseDate(dateString) {
  if (!dateString || typeof dateString !== 'string') return null;
  const parts = dateString.split('/');
  if (parts.length === 3) {
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // Month is 0-indexed
    const year = parseInt(parts[2], 10);
    if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
        // Basic validation
        const date = new Date(year, month, day);
        if (date.getFullYear() === year && date.getMonth() === month && date.getDate() === day) {
             return date;
        }
    }
  }
  return null;
}

// <<-- THÊM: Hàm parse ngày YYYY-MM-DD -->>
function parseIsoDate(dateString) {
  if (!dateString || typeof dateString !== 'string') return null;
  const parts = dateString.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // Month is 0-indexed
    const day = parseInt(parts[2], 10);
    if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
        const date = new Date(year, month, day);
        if (date.getFullYear() === year && date.getMonth() === month && date.getDate() === day) {
             return date;
        }
    }
  }
  return null;
} 
