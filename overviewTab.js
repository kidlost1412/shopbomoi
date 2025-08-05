// ----- OVERVIEW TAB SPECIFIC ----- 

// ----- DOM ELEMENTS (Overview Tab) -----
let datePickerInput; 
let statsTotalOrders, statsTotalRevenue;
let statsCompletedOrders, statsCompletedRevenue;
let statsShippedOrders, statsShippedRevenue;
let statsReturnedOrders, statsReturnedRevenue;
let statsReturningOrders, statsReturningRevenue;
let statsPackingOrders, statsPackingRevenue;
let statsConfirmedOrders, statsConfirmedRevenue;
let statsCanceledOrders, statsCanceledRevenue;
let presetButtons;
let refreshDataBtn;
let orderListSection, ordersTableBody, ordersPagination, ordersPerPage, orderListInfo, orderListStatus, closeOrderList;
let chartTypeButtons;
let revenueChartCtx, statusChartCtx;
let currentTrackingFilter = '';
let mainTableFilterInput;
let mainTableFilterValue = '';

// ----- STATE (Overview Tab) -----
let filteredOrders = []; // Orders filtered by the current date range
let currentFilterStatus = 'all'; // Status filter for the order list
let currentPage = 1;
let itemsPerPage = 10;
let currentChartType = 'line';

// ----- INITIALIZATION (Overview Tab) -----
async function initOverviewTab() {
    console.log("Initializing Overview Tab...");
    // Assign DOM elements
    datePickerInput = document.getElementById('date-range-picker');
    statsTotalOrders = document.getElementById('stat-total-orders');
    statsTotalRevenue = document.getElementById('stat-all-revenue');
    statsCompletedOrders = document.getElementById('stat-completed-orders');
    statsCompletedRevenue = document.getElementById('stat-completed-revenue');
    statsShippedOrders = document.getElementById('stat-shipped-orders');
    statsShippedRevenue = document.getElementById('stat-shipped-revenue');
    statsReturnedOrders = document.getElementById('stat-returned-orders');
    statsReturnedRevenue = document.getElementById('stat-returned-revenue');
    statsReturningOrders = document.getElementById('stat-returning-orders');
    statsReturningRevenue = document.getElementById('stat-returning-revenue');
    statsPackingOrders = document.getElementById('stat-packing-orders');
    statsPackingRevenue = document.getElementById('stat-packing-revenue');
    statsConfirmedOrders = document.getElementById('stat-confirmed-orders');
    statsConfirmedRevenue = document.getElementById('stat-confirmed-revenue');
    statsCanceledOrders = document.getElementById('stat-canceled-orders');
    statsCanceledRevenue = document.getElementById('stat-canceled-revenue');
    presetButtons = document.querySelectorAll('#home-tab-pane button[data-range]'); // Scope to overview tab
    refreshDataBtn = document.getElementById('refresh-data-btn');
    orderListSection = document.getElementById('order-list-section');
    ordersTableBody = document.getElementById('orders-table-body');
    ordersPagination = document.getElementById('orders-pagination');
    ordersPerPage = document.getElementById('orders-per-page');
    orderListInfo = document.getElementById('order-list-info');
    orderListStatus = document.getElementById('order-list-status');
    closeOrderList = document.getElementById('close-order-list');
    chartTypeButtons = document.querySelectorAll('#charts-row [data-chart-type]');
    revenueChartCtx = document.getElementById('revenue-chart')?.getContext('2d');
    statusChartCtx = document.getElementById('status-chart')?.getContext('2d');
    mainTableFilterInput = document.getElementById('order-id-filter-input');
    console.log("DOM elements assigned successfully");

    if (!datePickerInput || !revenueChartCtx || !statusChartCtx) {
        console.error("Essential DOM elements missing!");
        showError("Lỗi: Không tìm thấy các thành phần giao diện cần thiết cho tab Tổng quan.");
        return;
    }
    
    // 1. Initialize Flatpickr for Overview tab
    flatpickrInstance = flatpickr(datePickerInput, {
        mode: "range", dateFormat: "Y-m-d", locale: "vn",
        defaultDate: [getMonthRange(new Date()).start, getMonthRange(new Date()).end],
        onChange: function(selectedDates, dateStr, instance) {
            if (selectedDates.length === 2) { 
                processDateChange(selectedDates[0], selectedDates[1]); 
            }
        },
    });

    // 2. Setup Preset Buttons for Overview tab
    presetButtons.forEach(button => {
         button.addEventListener('click', () => {
             const range = button.getAttribute('data-range'); 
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
            if (flatpickrInstance) {
                flatpickrInstance.setDate([start, end], true); // true triggers onChange
            }
         });
     });

    // 3. Setup Refresh Button
    if (refreshDataBtn) {
        refreshDataBtn.addEventListener('click', async function() {
            await fetchData(true); // Force refresh
            if (flatpickrInstance && flatpickrInstance.selectedDates.length === 2) {
                processDateChange(flatpickrInstance.selectedDates[0], flatpickrInstance.selectedDates[1]);
            }
            updateLastUpdateTimeDisplay();
        });
    }

    // 4. Setup Clickable Stat Cards
    document.querySelectorAll('#stats-row .card.clickable').forEach(card => { // Scope to overview tab
        card.addEventListener('click', function() {
            const status = this.getAttribute('data-status');
            if (status) {
                displayOrderList(status);
            }
        });
    });

    // Event listener for the new Order ID filter
    if (mainTableFilterInput) {
        mainTableFilterInput.addEventListener('input', function() {
            mainTableFilterValue = this.value.trim().toLowerCase();
            // When Order ID filter changes, re-display the list, keeping current page and status
            displayOrderList(currentFilterStatus, true); 
        });
    }

    // 5. Setup Order List Controls
    if (closeOrderList) {
        closeOrderList.addEventListener('click', function() {
            if (orderListSection) orderListSection.classList.add('hidden');
        });
    }
    if (ordersPerPage) {
        ordersPerPage.addEventListener('change', function() {
            // Read the value *inside* the event listener
            const perPageValue = this.value;
            itemsPerPage = perPageValue === 'all' ? Infinity : parseInt(perPageValue);
            currentPage = 1; // Reset to first page when changing items per page
            displayOrderList(currentFilterStatus, true); // Redisplay with new pagination
        });
        // Set initial value
        itemsPerPage = ordersPerPage.value === 'all' ? Infinity : parseInt(ordersPerPage.value);
    }

    // 6. Setup Chart Type Buttons
    chartTypeButtons.forEach(button => {
        button.addEventListener('click', function() {
            chartTypeButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            currentChartType = this.getAttribute('data-chart-type');
            // Re-render charts if data exists
            if (filteredOrders.length > 0) {
                const statistics = calculateStatistics(filteredOrders);
                updateCharts(filteredOrders, statistics);
            }
        });
    });
    
    // 7. Fetch initial data and process
    const success = await fetchData();
    if (success && flatpickrInstance && flatpickrInstance.selectedDates.length === 2) {
         processDateChange(flatpickrInstance.selectedDates[0], flatpickrInstance.selectedDates[1]);
    } else if (success) {
         hideLoading();
    } else {
         hideLoading();
    }
    updateLastUpdateTimeDisplay();

    // 8. Setup Excel Export Button
    const exportExcelBtn = document.getElementById('export-orders-excel-btn');
    if (exportExcelBtn) {
        exportExcelBtn.addEventListener('click', () => {
            const ordersToExport = getFilteredOrdersForDisplay();
            exportOrdersToExcel(ordersToExport, `Danh sách đơn hàng - ${currentFilterStatus}`);
        });
    }

    // 9. Setup Tracking Number Filter
    const trackingFilterInput = document.getElementById('tracking-filter-input');
    if (trackingFilterInput) {
        trackingFilterInput.addEventListener('input', function() {
            currentTrackingFilter = this.value.trim();
            // Lọc lại danh sách đơn theo trạng thái và tracking filter
            const ordersToList = getFilteredOrdersForDisplay();
            renderOrdersTable(ordersToList);
        });
    }
}

// ----- DATA FETCHING AND PROCESSING (Overview Tab) -----

/**
 * Processes raw order data (from global rawData) into a structured format
 * suitable for the Overview tab, combining multi-line orders.
 * @param {Array<Object>} inputRawData - The raw data array (global `rawData`).
 * @returns {Array<Object>} An array of processed order objects, each with a `products` array.
 */
function processRawDataIntoOrders(inputRawData) {
    console.log(`Processing raw data into orders. Input rows: ${inputRawData?.length || 0}`);
    if (!inputRawData || !Array.isArray(inputRawData) || inputRawData.length === 0) {
        console.warn("No valid raw data to process!");
        return [];
    }
    
    const ordersData = {};
    let processedRowCount = 0;
    let multiLineProductCount = 0;

    // Define expected column names (case-insensitive matching might be good)
    const idCol = 'ID';
    const statusCol = 'Trạng thái';
    const createDateCol = 'Ngày tạo đơn';
    const shipDateCol = 'Ngày giờ đẩy đơn sang đvvc';
    const revenueColN = 'Doanh thu chưa trừ phí sàn'; // Cột N
    const revenueColO = 'Tiền thanh toán thực tế';   // Cột O
    const productCol = 'Sản phẩm';
    const quantityCol = 'Số lượng';
    const imageCol = 'Link'; // Alternative: 'Ảnh SP', 'link sản phẩm', 'hình ảnh'
    const trackingCol = 'Mã vận đơn';
    const verificationCol = 'Tình trạng đối soát'; // Alternative: 'Thẻ'
    const addressCol = 'Địa chỉ giao'; // Alternative: 'Tỉnh thành phố'
    const affFeeCol = 'phí aff'; // Alternative: 'Phí AFF'
    const affNameCol = 'tên aff'; // Alternative: 'Tên AFF'
    const shippingFeeCol = 'tiền spf ship'; // Alternative: 'Phí vận chuyển'
    const platformFeeCol = 'tiền phí 8%'; // Alternative: 'Phí sàn'
    const xtraFeeCol = 'phí xtra'; // Alternative: 'Phí Xtra'
    const flashSaleFeeCol = 'phí flash sale'; // Alternative: 'Phí Flash Sale'
    const netRevenueCol = 'tiền thực nhận';
    const subsidyCol = 'Sàn trợ giá';
    const notesCol = 'test 1'; // Column AH from raw data for Ghi chú

    // Function to get value from row, checking alternative keys
    const getVal = (row, keys) => {
        if (!row) return undefined;
        for (const key of keys) {
            // Check if the key exists and the value is not null/undefined/empty string
            if (row.hasOwnProperty(key) && row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
                return String(row[key]).trim();
            }
        }
        return undefined;
    };

    // --- Main Loop --- Find main order rows and process subsequent lines
    for (let i = 0; i < inputRawData.length; i++) {
        const mainRow = inputRawData[i];
        const mainOrderId = getVal(mainRow, [idCol]);

        // Check if this row represents the start of a new order
        if (mainOrderId && !mainOrderId.startsWith('_')) {
            processedRowCount++;
            
            // Initialize order if not already present (handles cases where an order might appear multiple times)
            if (!ordersData[mainOrderId]) {
                const status = getVal(mainRow, [statusCol]);
                let dateToUse = getVal(mainRow, [shipDateCol]);
                // Use creation date for specific statuses or if ship date is missing
                if (!dateToUse || status === DA_HUY || status === DA_XAC_NHAN) {
                    dateToUse = getVal(mainRow, [createDateCol]);
                }

                ordersData[mainOrderId] = {
                    id: mainOrderId,
                    status: status || 'Không rõ',
                    date: formatDateFromTiktokFormat(dateToUse),
                    dateObj: null, 
                    totalRevenue: 0, 
                    netRevenue: 0, 
                    products: [],
                    trackingNumber: getVal(mainRow, [trackingCol]),
                    verificationStatus: getVal(mainRow, [verificationCol, 'Thẻ']), 
                    customerAddress: getVal(mainRow, [addressCol, 'Tỉnh thành phố']),
                    originalPriceAgg: 0, 
                    platformSubsidyAgg: 0, 
                    affFeeAgg: 0, 
                    shippingFeeAgg: 0, 
                    platformFeeAgg: 0, 
                    xtraFeeAgg: 0, 
                    flashSaleFeeAgg: 0, 
                    affName: getVal(mainRow, [affNameCol]),
                    // Initialize product count for logging
                    _productLinesProcessed: 0,
                    notes: getVal(mainRow, [notesCol]) // Add notes from raw data
                };
            }
            
            const currentOrder = ordersData[mainOrderId];

            // Helper function to add/update product in currentOrder.products
            const addOrUpdateProduct = (productName, quantity, revenue, imageUrl) => {
                if (productName === 'Sản phẩm không tên' && isNaN(revenue)) return; // Avoid adding truly empty/invalid lines

                const existingProduct = currentOrder.products.find(p => p.productName === productName);
                if (existingProduct) {
                    existingProduct.quantity += isNaN(quantity) ? 1 : quantity;
                    if (!isNaN(revenue)) existingProduct.revenue += revenue;
                } else {
                    currentOrder.products.push({
                        productName: productName,
                        quantity: isNaN(quantity) ? 1 : quantity,
                        revenue: isNaN(revenue) ? 0 : revenue,
                        imageUrl: imageUrl
                    });
                }
            };

            // --- Process the main row itself as the first product line --- 
            const mainProductName = getVal(mainRow, [productCol]) || 'Sản phẩm không tên';
            const mainQuantity = parseInt(getVal(mainRow, [quantityCol]) || '1', 10);
            const mainImageUrl = getVal(mainRow, [imageCol, 'Ảnh SP', 'link sản phẩm', 'hình ảnh']);
            const useRevenueColO = currentOrder.status === DA_HOAN || currentOrder.status === DANG_HOAN || currentOrder.status === DA_HUY || currentOrder.status === DA_XAC_NHAN;
            const revenueColToUse = useRevenueColO ? revenueColO : revenueColN;
            const mainProductRevenue = parseRevenueValue(getVal(mainRow, [revenueColToUse]));
            
            addOrUpdateProduct(mainProductName, mainQuantity, mainProductRevenue, mainImageUrl);
            if (!isNaN(mainProductRevenue)) currentOrder.totalRevenue += mainProductRevenue; // totalRevenue still sums up all product revenues
            currentOrder._productLinesProcessed++; // Still count lines for logging if needed
            
            // Aggregate financials from the main row
            const netRevenue = parseRevenueValue(getVal(mainRow, [netRevenueCol]));
            const originalPrice = parseRevenueValue(getVal(mainRow, [revenueColN]));
            const platformSubsidy = parseRevenueValue(getVal(mainRow, [subsidyCol]));
            const affFee = parseRevenueValue(getVal(mainRow, [affFeeCol, 'Phí AFF']));
            const shippingFee = parseRevenueValue(getVal(mainRow, [shippingFeeCol, 'Phí vận chuyển']));
            const platformFee = parseRevenueValue(getVal(mainRow, [platformFeeCol, 'Phí sàn']));
            const xtraFee = parseRevenueValue(getVal(mainRow, [xtraFeeCol, 'Phí Xtra']));
            const flashSaleFee = parseRevenueValue(getVal(mainRow, [flashSaleFeeCol, 'Phí Flash Sale']));

            if (!isNaN(netRevenue)) currentOrder.netRevenue += netRevenue;
            if (!isNaN(originalPrice)) currentOrder.originalPriceAgg += originalPrice;
            if (!isNaN(platformSubsidy)) currentOrder.platformSubsidyAgg += platformSubsidy;
            if (!isNaN(affFee)) currentOrder.affFeeAgg += affFee;
            if (!isNaN(shippingFee)) currentOrder.shippingFeeAgg += shippingFee;
            if (!isNaN(platformFee)) currentOrder.platformFeeAgg += platformFee;
            if (!isNaN(xtraFee)) currentOrder.xtraFeeAgg += xtraFee;
            if (!isNaN(flashSaleFee)) currentOrder.flashSaleFeeAgg += flashSaleFee;

            // --- Look ahead for subsequent rows belonging to this order --- 
            let subIndex = i + 1;
            while (subIndex < inputRawData.length) {
                const subRow = inputRawData[subIndex];
                const subOrderId = getVal(subRow, [idCol]);

                // Check if the sub-row belongs to the current main order
                if (!subOrderId || subOrderId.startsWith('_')) {
                    multiLineProductCount++;
                    // Process this sub-row's product and financial details
                    const subProductName = getVal(subRow, [productCol]) || 'Sản phẩm phụ không tên';
                    const subQuantity = parseInt(getVal(subRow, [quantityCol]) || '1', 10);
                    const subImageUrl = getVal(subRow, [imageCol, 'Ảnh SP', 'link sản phẩm', 'hình ảnh']);
                    // Use the same revenue column logic based on the *main order's status*
                    const subProductRevenue = parseRevenueValue(getVal(subRow, [revenueColToUse]));

                    addOrUpdateProduct(subProductName, subQuantity, subProductRevenue, subImageUrl);
                    if (!isNaN(subProductRevenue)) currentOrder.totalRevenue += subProductRevenue; // totalRevenue still sums up all product revenues
                    currentOrder._productLinesProcessed++; // Still count lines for logging
                    
                    // Aggregate financials from the sub-row
                    const subNetRevenue = parseRevenueValue(getVal(subRow, [netRevenueCol]));
                    const subOriginalPrice = parseRevenueValue(getVal(subRow, [revenueColN]));
                    const subPlatformSubsidy = parseRevenueValue(getVal(subRow, [subsidyCol]));
                    const subAffFee = parseRevenueValue(getVal(subRow, [affFeeCol, 'Phí AFF']));
                    const subShippingFee = parseRevenueValue(getVal(subRow, [shippingFeeCol, 'Phí vận chuyển']));
                    const subPlatformFee = parseRevenueValue(getVal(subRow, [platformFeeCol, 'Phí sàn']));
                    const subXtraFee = parseRevenueValue(getVal(subRow, [xtraFeeCol, 'Phí Xtra']));
                    const subFlashSaleFee = parseRevenueValue(getVal(subRow, [flashSaleFeeCol, 'Phí Flash Sale']));

                    if (!isNaN(subNetRevenue)) currentOrder.netRevenue += subNetRevenue;
                    if (!isNaN(subOriginalPrice)) currentOrder.originalPriceAgg += subOriginalPrice;
                    if (!isNaN(subPlatformSubsidy)) currentOrder.platformSubsidyAgg += subPlatformSubsidy;
                    if (!isNaN(subAffFee)) currentOrder.affFeeAgg += subAffFee;
                    if (!isNaN(subShippingFee)) currentOrder.shippingFeeAgg += subShippingFee;
                    if (!isNaN(subPlatformFee)) currentOrder.platformFeeAgg += subPlatformFee;
                    if (!isNaN(subXtraFee)) currentOrder.xtraFeeAgg += subXtraFee;
                    if (!isNaN(subFlashSaleFee)) currentOrder.flashSaleFeeAgg += subFlashSaleFee;

                    subIndex++;
                } else {
                    // Found the next main order ID, stop looking ahead for this mainOrderId
                    break;
                }
            }
            // Move the main loop index past the processed sub-rows
            i = subIndex - 1; 
        } else {
            // This row is either a sub-row (already processed by look-ahead) or invalid, skip it
        }
    }

    // Convert the ordersData object into an array
    const aggregatedOrders = Object.values(ordersData);

    // Log details of a few multi-product orders for verification
    let multiProductOrdersLogged = 0;
    aggregatedOrders.forEach(order => {
        if (order.products.length > 1 && multiProductOrdersLogged < 3) {
            multiProductOrdersLogged++;
        }
    });

    return aggregatedOrders;
}

/**
 * Parses the TikTok-specific date format (e.g., "12:28 29/11/2024")
 * into "YYYY-MM-DD".
 * @param {string} dateString - The input date string.
 * @returns {string|null} - Formatted date string or null.
 */
function formatDateFromTiktokFormat(dateString) {
    if (!dateString || typeof dateString !== 'string') return null;
    
    try {
        dateString = dateString.trim();
        // Format: "HH:MM DD/MM/YYYY"
        if (dateString.includes(' ') && dateString.includes('/')) {
            const parts = dateString.split(' ');
            const datePart = parts.length > 1 ? parts[1] : parts[0]; 
            return formatDatePart(datePart);
        }
        // Format: "DD/MM/YYYY"
        else if (dateString.includes('/')) {
            return formatDatePart(dateString);
        }
    } catch (e) {
        console.error(`[ERROR] Error parsing TikTok date format '${dateString}': ${e.message}`);
    }
    
    return null; // Return null if parsing fails or format is unexpected
}

/**
 * Helper to convert "DD/MM/YYYY" to "YYYY-MM-DD".
 * @param {string} datePart - The date string part "DD/MM/YYYY".
 * @returns {string|null} - Formatted date string or null.
 */
function formatDatePart(datePart) {
    const dateParts = datePart.split('/');
    if (dateParts.length === 3) {
        const day = dateParts[0].padStart(2, '0');
        const month = dateParts[1].padStart(2, '0');
        const year = dateParts[2];
        // Basic validation
        if (year.length === 4 && parseInt(year) > 2000 && 
            parseInt(month) >= 1 && parseInt(month) <= 12 && 
            parseInt(day) >= 1 && parseInt(day) <= 31) {
            return `${year}-${month}-${day}`;
        }
    }
    return null;
}

/**
 * Parses a currency string (e.g., "45.000" or "45,000.50") into a float.
 * @param {string} revenueString - The currency string.
 * @returns {number} - The parsed float value, or NaN if invalid.
 */
function parseRevenueValue(revenueString) {
    if (typeof revenueString === 'number') return revenueString; // Already a number
    if (!revenueString || typeof revenueString !== 'string') return NaN;
    
    // Remove currency symbols, thousands separators (.), replace decimal comma with dot
    const cleanedString = revenueString.replace(/[^\d,-]/g, '').replace(',', '.'); 
    
    // If multiple dots remain after cleaning, it's likely invalid (e.g., from bad input)
    if ((cleanedString.match(/\./g) || []).length > 1) {
         // Fallback: try removing all dots if it looks like only thousands separators were used
         const noDotsCleaned = revenueString.replace(/[^\d]/g, '');
         const num = parseFloat(noDotsCleaned);
         return isNaN(num) ? NaN : num;
    } 

    const number = parseFloat(cleanedString);
    return isNaN(number) ? NaN : number;
}

/**
 * Converts date strings (YYYY-MM-DD) in orders to Date objects (`dateObj`).
 * Filters out orders with invalid dates.
 * Modifies the input array directly.
 * @param {Array<Object>} orders - The array of order objects.
 */
function processOrderDates(orders) {
    let invalidDateCount = 0;
    const validOrders = [];

    orders.forEach(order => {
        if (order.date && typeof order.date === 'string' && order.date.match(/^\d{4}-\d{2}-\d{2}$/)) {
            // Create Date object at the beginning of the day in local timezone
            const dateParts = order.date.split('-');
            const year = parseInt(dateParts[0]);
            const month = parseInt(dateParts[1]) - 1; // JS month is 0-indexed
            const day = parseInt(dateParts[2]);
            order.dateObj = new Date(year, month, day);

            if (isNaN(order.dateObj.getTime())) {
                console.warn(`   - [WARN] Invalid date object created for date string: "${order.date}" (ID: ${order.id})`);
                order.dateObj = null;
                invalidDateCount++;
            } else {
                validOrders.push(order);
            }
        } else {
            console.warn(`   - [WARN] Invalid or missing date string format: "${order.date}" (ID: ${order.id})`);
            order.dateObj = null; // Ensure invalid orders don't have dateObj
            invalidDateCount++;
        }
    });

    if (invalidDateCount > 0) {
        console.warn(`Removed ${invalidDateCount} orders due to invalid/missing dates.`);
        // Replace the original array content with only valid orders
        orders.length = 0; // Clear original array
        orders.push(...validOrders); // Add valid orders back
    }
}

/**
 * Filters the globally stored `allOrders` based on the selected date range.
 * @param {Date} startDate - The start date of the range.
 * @param {Date} endDate - The end date of the range.
 * @returns {Array<Object>} - An array of orders within the specified date range.
 */
function filterDataByDateRange(startDate, endDate) {
     if (!(startDate instanceof Date) || !(endDate instanceof Date)) {
         console.warn("[ERROR] Invalid dates provided for filtering.");
         return [];
     }
     const startOfDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 0, 0, 0, 0);
     const endOfDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59, 999);
     
     const filtered = allOrders.filter(order => {
         // Ensure order.dateObj is a valid Date
         return order.dateObj instanceof Date && !isNaN(order.dateObj) && 
                order.dateObj >= startOfDay && order.dateObj <= endOfDay;
    });
    
    return filtered;
}

/**
 * Calculates statistics based on the filtered orders for the Overview tab.
 * @param {Array<Object>} currentFilteredOrders - Orders filtered by date range.
 * @returns {Object} - An object containing calculated statistics.
 */
function calculateStatistics(currentFilteredOrders) {
    const stats = {
        // Totals based on TONG_DON_STATUSES
        totalOrders: 0, 
        totalRevenue: 0, 
        // Counts and revenues for each status defined in STATUS_MAP
        statusCounts: {}, 
        statusRevenue: {}
    };

    // Initialize counts and revenue for all possible statuses
    for (const key in STATUS_MAP) {
        const statusValue = STATUS_MAP[key].statusValue;
        if (statusValue) { // Only for actual statuses, not 'all'
            stats.statusCounts[statusValue] = 0;
            stats.statusRevenue[statusValue] = 0;
        }
    }
    stats.statusCounts['Không rõ'] = 0; // Handle potential unknown statuses
    stats.statusRevenue['Không rõ'] = 0;

    // Calculate stats
    currentFilteredOrders.forEach(order => {
        const status = order.status || 'Không rõ';
        const revenue = order.totalRevenue; // Use totalRevenue (calculated in processRawData)

        // Increment count for the specific status
        stats.statusCounts[status] = (stats.statusCounts[status] || 0) + 1;
        // Add revenue for the specific status
        stats.statusRevenue[status] = (stats.statusRevenue[status] || 0) + (isNaN(revenue) ? 0 : revenue);
        
        // Add to overall totals if status is in TONG_DON_STATUSES
        if (TONG_DON_STATUSES.includes(status)) {
            stats.totalOrders++;
            stats.totalRevenue += (isNaN(revenue) ? 0 : revenue);
        }
    });

    return stats;
}

// ----- UI UPDATES (Overview Tab) -----

/**
 * Updates the statistics cards in the UI.
 * @param {Object} stats - The calculated statistics object.
 */
function updateUICards(stats) {
    // Update card for 'all' status (calculated total)
    if (statsTotalOrders) statsTotalOrders.textContent = (stats.totalOrders || 0).toLocaleString('vi-VN');
    if (statsTotalRevenue) statsTotalRevenue.textContent = formatCurrency(stats.totalRevenue || 0);

    // Update cards for specific statuses using STATUS_MAP
    for (const key in STATUS_MAP) {
        if (key === 'all') continue; // Skip 'all' as it's handled above
        
        const config = STATUS_MAP[key];
        const statusValue = config.statusValue;
        const count = stats.statusCounts[statusValue] || 0;
        const revenue = stats.statusRevenue[statusValue] || 0;
        
        const countElement = document.getElementById(config.cardId);
        const revenueElement = document.getElementById(config.revenueId);
        
        if (countElement) {
            countElement.textContent = count.toLocaleString('vi-VN');
        }
        if (revenueElement) {
            revenueElement.textContent = formatCurrency(revenue);
        }
    }
}

/**
 * Updates the Revenue and Status charts.
 * @param {Array<Object>} currentFilteredOrders - Orders filtered by date range.
 * @param {Object} stats - Calculated statistics object.
 */
function updateCharts(currentFilteredOrders, stats) {
     if (revenueChartCtx) {
         const revenueByDay = {};
         currentFilteredOrders.forEach(order => {
            // Only include revenue from orders matching TONG_DON_STATUSES for this chart
            if (TONG_DON_STATUSES.includes(order.status) && order.date && !isNaN(order.totalRevenue)) {
                 revenueByDay[order.date] = (revenueByDay[order.date] || 0) + order.totalRevenue;
            }
        });
        const sortedDays = Object.keys(revenueByDay).sort((a, b) => new Date(a) - new Date(b));
        const revenueData = sortedDays.map(date => revenueByDay[date]);
        const revenueLabels = sortedDays.map(date => {
            // Format as MM-DD
            const parts = date.split('-');
            return parts.length === 3 ? `${parts[1]}-${parts[2]}` : date;
        });

        if (revenueChartInstance) { revenueChartInstance.destroy(); }
        revenueChartInstance = new Chart(revenueChartCtx, {
             type: currentChartType, // Use state variable for type
             data: { 
                labels: revenueLabels, 
                datasets: [{ 
                    label: 'Doanh thu (Cột R)', 
                    data: revenueData, 
                    borderColor: '#00a2ff', 
                    backgroundColor: 'rgba(0, 162, 255, 0.2)', 
                    tension: 0.1, 
                    fill: true 
                }] 
            },
             options: { 
                scales: { 
                    y: { 
                        beginAtZero: true, 
                        ticks: { callback: value => formatCurrency(value) } 
                    } 
                }, 
                responsive: true, 
                maintainAspectRatio: false, 
                plugins: { 
                    tooltip: { 
                        callbacks: { 
                            label: (context) => `${context.dataset.label}: ${formatCurrency(context.parsed.y)}` 
                        } 
                    } 
                } 
            }
        });
    }

    if (statusChartCtx) {
         // Filter out statuses with zero count
         const statusLabelsRaw = Object.keys(stats.statusCounts).filter(label => stats.statusCounts[label] > 0);
         // Sort labels by count descending
         const statusLabels = statusLabelsRaw.sort((a, b) => stats.statusCounts[b] - stats.statusCounts[a]);
         const statusData = statusLabels.map(label => stats.statusCounts[label]);
         const backgroundColors = statusLabels.map(label => STATUS_COLORS[label]?.bg || '#cccccc'); // Use grey for unknown

         if (statusChartInstance) { statusChartInstance.destroy(); }
         statusChartInstance = new Chart(statusChartCtx, {
             type: 'doughnut', 
             data: { 
                labels: statusLabels, 
                datasets: [{ 
                    label: 'Số lượng', 
                    data: statusData, 
                    backgroundColor: backgroundColors, 
                    hoverOffset: 4 
                }] 
            },
             options: { 
                responsive: true, 
                maintainAspectRatio: false, 
                plugins: { 
                    legend: { 
                        position: 'top', 
                        labels: { padding: 10 } 
                    }, 
                    tooltip: { 
                        callbacks: { 
                            label: (context) => ` ${context.label}: ${context.parsed.toLocaleString('vi-VN')}` 
                        } 
                    } 
                } 
            }
        });
    }
}

/**
 * Main function to process data when the date range changes.
 * @param {Date} startDate - The selected start date.
 * @param {Date} endDate - The selected end date.
 */
function processDateChange(startDate, endDate) {
    hideError(); // Clear previous errors
    if (!startDate || !endDate) { 
        console.warn("[ERROR] Date change processed with invalid dates.");
        showError("Ngày bắt đầu hoặc kết thúc không hợp lệ.");
        return; 
    }
    showLoading("Đang cập nhật số liệu...");

    // Use setTimeout to allow the loading indicator to show before heavy processing
    setTimeout(() => {
        try {
            // Filter data based on the new date range
            filteredOrders = filterDataByDateRange(startDate, endDate);
            
            // Calculate statistics on the newly filtered data
            const statistics = calculateStatistics(filteredOrders);
            
            // Update UI elements
            updateUICards(statistics);
            updateCharts(filteredOrders, statistics);
            
            // Hide the order list section when the date range changes
            if (orderListSection) orderListSection.classList.add('hidden');
            
            hideLoading();
        } catch (error) {
            console.error("Error during date processing:", error);
            showError(`Lỗi khi xử lý dữ liệu: ${error.message}`);
            hideLoading();
        }
    }, 50); // Small delay
}

// ----- ORDER LIST FUNCTIONS (Overview Tab) -----

/**
 * Filters orders based on the selected status card.
 * Uses the globally stored `filteredOrders` (already filtered by date).
 * @param {string} statusKey - The key from STATUS_MAP (e.g., 'completed', 'all').
 * @returns {Array<Object>} - Orders filtered by status.
 */
function filterOrdersByStatus(statusKey) {
    if (!STATUS_MAP[statusKey]) {
        return filteredOrders; // Return date-filtered list if status is invalid
    }
    
    const filterFunction = STATUS_MAP[statusKey].filter;
    return filteredOrders.filter(filterFunction);
}

/**
 * Displays the order list section, filtered by status, and handles pagination.
 * @param {string} statusKey - The status key (from STATUS_MAP) to filter by.
 * @param {boolean} keepCurrentPage - If true, stays on the current page number (used for changing items per page).
 */
function displayOrderList(statusKey, keepCurrentPage = false) {
    if (!keepCurrentPage) {
        currentFilterStatus = statusKey;
        currentPage = 1; // Reset to page 1 when status changes
    }
    
    if (!orderListSection || !orderListStatus) {
        return;
    }

    // Update list header/title
    const statusConfig = STATUS_MAP[statusKey];
    orderListStatus.textContent = statusConfig ? statusConfig.display : statusKey;
    orderListStatus.className = 'badge ms-2'; // Reset classes
    let statusColor = '#6c757d'; // Default color
    if (statusKey === 'all') {
        statusColor = 'var(--primary-color)'; // Use primary for 'all'
    } else if (statusConfig && statusConfig.statusValue && STATUS_COLORS[statusConfig.statusValue]) {
        statusColor = STATUS_COLORS[statusConfig.statusValue].bg;
    }
    orderListStatus.style.backgroundColor = statusColor;
    orderListStatus.style.color = 'white'; // Assuming all status badges have white text

    // Get orders filtered by status + tracking
    const ordersToList = getFilteredOrdersForDisplay();

    const exportExcelBtn = document.getElementById('export-orders-excel-btn');
    if (exportExcelBtn) {
        if (ordersToList && ordersToList.length > 0) {
            exportExcelBtn.disabled = false;
        } else {
            exportExcelBtn.disabled = true;
        }
    }
    
    // Render the table with pagination
    renderOrdersTable(ordersToList);
    
    // Show the section
    orderListSection.classList.remove('hidden');
    
    // Scroll into view if it's a new filter action
    if (!keepCurrentPage) {
        orderListSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

/**
 * Renders the orders table content and pagination controls.
 * @param {Array<Object>} orders - The array of orders to display (already filtered).
 */
function renderOrdersTable(orders) {
    if (!ordersTableBody) return;
    
    ordersTableBody.innerHTML = '';
    
    if (!orders || orders.length === 0) {
        // Handle empty case
        const emptyRow = document.createElement('tr');
        const emptyCell = document.createElement('td');
        emptyCell.colSpan = 7; // Changed from 6 to 7 to include Ghi chú column
        emptyCell.textContent = 'Không có đơn hàng nào.';
        emptyCell.classList.add('text-center', 'py-3');
        emptyRow.appendChild(emptyCell);
        ordersTableBody.appendChild(emptyRow);
        // Also disable export button if no orders
        const exportBtn = document.getElementById('export-orders-excel-btn');
        if (exportBtn) exportBtn.disabled = true;
        return;
    }
    
    // Enable export button if there are orders
    const exportBtn = document.getElementById('export-orders-excel-btn');
    if (exportBtn) exportBtn.disabled = false;

    // Get orders to display for current page
    const startIdx = (currentPage - 1) * itemsPerPage;
    const endIdx = itemsPerPage === Infinity ? orders.length : Math.min(startIdx + itemsPerPage, orders.length);
    const displayedOrders = orders.slice(startIdx, endIdx);
    
    // Render each order
    displayedOrders.forEach(order => {
        const row = document.createElement('tr');
        row.addEventListener('click', () => showOrderDetail(order.id));
        
        // Order ID Column
        const idCell = document.createElement('td');
        idCell.textContent = order.id;
        idCell.setAttribute('data-label', 'ID Đơn hàng:');
        row.appendChild(idCell);
    
        // Date Column
        const dateCell = document.createElement('td');
        dateCell.textContent = formatDisplayDate(order.date);
        dateCell.setAttribute('data-label', 'Ngày:');
        row.appendChild(dateCell);
        
        // Tracking Number Column (New)
        const trackingCell = document.createElement('td');
        trackingCell.textContent = order.trackingNumber || '-';
        trackingCell.setAttribute('data-label', 'Mã vận đơn:');
        row.appendChild(trackingCell);
        
        // Status Column
        const statusCell = document.createElement('td');
        statusCell.innerHTML = getStatusBadgeHTML(order.status);
        statusCell.setAttribute('data-label', 'Trạng thái:');
        row.appendChild(statusCell);
        
        // Products Column
        const productsCell = document.createElement('td');
        if (order.products && order.products.length > 0) {
            productsCell.textContent = `${order.products.length} sản phẩm`;
    } else {
            productsCell.textContent = '-';
        }
        productsCell.setAttribute('data-label', 'Sản phẩm:');
        row.appendChild(productsCell);

        // Notes Column (Ghi chú)
        const notesCell = document.createElement('td');
        notesCell.textContent = order.notes || '-'; // Display notes or '-' if empty
        notesCell.setAttribute('data-label', 'Ghi chú:');
        row.appendChild(notesCell);
        
        // Revenue Column
        const revenueCell = document.createElement('td');
        revenueCell.textContent = formatCurrency(order.totalRevenue);
        revenueCell.classList.add('text-end');
        revenueCell.setAttribute('data-label', 'Doanh thu:');
        row.appendChild(revenueCell);
        
        ordersTableBody.appendChild(row);
    });
    
    // Update pagination info
    if (orderListInfo) {
        if (itemsPerPage === Infinity) {
            orderListInfo.textContent = `Hiển thị tất cả ${orders.length} đơn hàng`;
        } else {
            const start = orders.length === 0 ? 0 : startIdx + 1;
            orderListInfo.textContent = `Hiển thị ${start} đến ${endIdx} trong tổng số ${orders.length} đơn hàng`;
        }
    }
    
    // Update pagination
    if (ordersPagination) {
        const totalPages = itemsPerPage === Infinity ? 1 : Math.ceil(orders.length / itemsPerPage);
        renderPagination(totalPages, orders.length);
    }
}

/**
 * Renders the pagination controls.
 * @param {number} totalPages - The total number of pages.
 * @param {number} totalItems - Total number of items being paginated.
 */
function renderPagination(totalPages, totalItems) {
    if (!ordersPagination) return;
    ordersPagination.innerHTML = ''; // Clear existing pagination

    if (totalPages <= 1 || itemsPerPage === Infinity) {
        return; // No pagination needed if 1 page or showing all
    }

    const createPageItem = (pageNumber, text, isActive = false, isDisabled = false, isEllipsis = false) => {
        const li = document.createElement('li');
        li.className = `page-item${isActive ? ' active' : ''}${isDisabled ? ' disabled' : ''}`;
        const a = document.createElement('a');
        a.className = 'page-link';
        a.href = '#';
        a.innerHTML = text;
        if (!isEllipsis && !isDisabled) {
            a.addEventListener('click', (e) => {
                e.preventDefault();
                currentPage = pageNumber;
                displayOrderList(currentFilterStatus, true); // Re-render list for the new page
            });
        }
        li.appendChild(a);
        return li;
    };

    // Previous Button
    ordersPagination.appendChild(createPageItem(currentPage - 1, '&laquo;', false, currentPage === 1));

    // Page Number Buttons (with ellipsis)
    const MAX_VISIBLE_PAGES = 5;
    let startPage, endPage;

    if (totalPages <= MAX_VISIBLE_PAGES) {
        startPage = 1;
        endPage = totalPages;
    } else {
        const maxPagesBeforeCurrent = Math.floor(MAX_VISIBLE_PAGES / 2);
        const maxPagesAfterCurrent = Math.ceil(MAX_VISIBLE_PAGES / 2) - 1;
        if (currentPage <= maxPagesBeforeCurrent) {
            startPage = 1;
            endPage = MAX_VISIBLE_PAGES;
        } else if (currentPage + maxPagesAfterCurrent >= totalPages) {
            startPage = totalPages - MAX_VISIBLE_PAGES + 1;
            endPage = totalPages;
        } else {
            startPage = currentPage - maxPagesBeforeCurrent;
            endPage = currentPage + maxPagesAfterCurrent;
        }
    }

    // Ellipsis at the beginning?
    if (startPage > 1) {
        ordersPagination.appendChild(createPageItem(1, '1'));
        if (startPage > 2) {
            ordersPagination.appendChild(createPageItem(0, '...', false, true, true));
        }
    }

    // Render page numbers
    for (let i = startPage; i <= endPage; i++) {
        ordersPagination.appendChild(createPageItem(i, i.toString(), i === currentPage));
    }

    // Ellipsis at the end?
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            ordersPagination.appendChild(createPageItem(0, '...', false, true, true));
        }
        ordersPagination.appendChild(createPageItem(totalPages, totalPages.toString()));
    }

    // Next Button
    ordersPagination.appendChild(createPageItem(currentPage + 1, '&raquo;', false, currentPage === totalPages));
}

/**
 * Generates HTML for a status badge based on STATUS_COLORS.
 * @param {string} status - The order status string.
 * @returns {string} - HTML span element for the badge.
 */
function getStatusBadgeHTML(status) {
    const colorInfo = STATUS_COLORS[status] || {bg: '#6c757d', text: 'white'}; // Default grey
    return `<span class="status-badge" style="background-color: ${colorInfo.bg}; color: ${colorInfo.text};">${status}</span>`;
}

/**
 * Formats a date string (YYYY-MM-DD) into a display format (DD/MM/YYYY).
 * @param {string} dateString - Input date string.
 * @returns {string} - Formatted date string or empty string.
 */
function formatDisplayDate(dateString) {
    if (!dateString) return 'N/A';
    const dateObj = new Date(dateString);
    if (isNaN(dateObj.getTime())) return dateString;
    return dateObj.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// ----- ORDER DETAIL MODAL (Overview Tab) -----

/**
 * Shows the order detail modal with information for the specified order.
 * @param {string} orderId - The ID of the order to display.
 */
function showOrderDetail(orderId) {
    try {
        // Find the processed order object first (contains aggregated data)
        const processedOrder = allOrders.find(o => o.id === orderId);
        if (!processedOrder) {
            showError(`Lỗi: Không tìm thấy dữ liệu đã xử lý cho đơn hàng ${orderId}.`);
            return;
        }

        // Find all raw data rows for this order ID (including potential subsequent lines)
        let orderRawRows = [];
        if (rawData && Array.isArray(rawData)) {
            let foundMainRow = false;
            for (let i = 0; i < rawData.length; i++) {
                 const row = rawData[i];
                 // --- START FIX: Add checks for valid row object and 'ID' property --- 
                 if (row && typeof row === 'object' && row.hasOwnProperty('ID')) { 
                     const rowId = String(row['ID']).trim(); // Now safe to access 'ID'
                     // --- END FIX ---
                 
                     if (rowId === orderId) {
                         orderRawRows.push(row);
                         foundMainRow = true;
                     } else if (foundMainRow && (!rowId || rowId.startsWith('_'))) {
                         // Found a subsequent row belonging to the same order
                         orderRawRows.push(row);
                     } else if (foundMainRow && rowId && !rowId.startsWith('_')) {
                         // Found the next order ID, stop collecting rows
                         break;
                     }
                 } else {
                     // Log rows that don't match expected structure (optional)
                     // console.warn(`[WARN] Skipping unexpected row format in rawData at index ${i}: ${JSON.stringify(row)}`);
                 }
            }
        }

        if (orderRawRows.length === 0) {
             console.warn(`[WARN] No raw data rows found for Order ID: ${orderId}. Using processed data only.`);
             // We can still show some info from processedOrder if needed
        } else {
            console.log(`Found ${orderRawRows.length} raw data rows for Order ID: ${orderId}.`);
        }
        
        // --- Populate Modal --- 
        const modal = document.getElementById('orderDetailModal');
        if (!modal) { console.warn("[ERROR] Order Detail Modal element not found."); return; }

        // Use data primarily from the *processedOrder* object, which has aggregated financials.
        // Use raw data only for fields not easily aggregated or for the product list display.
        
        // Header
        modal.querySelector('#detail-order-id-header').textContent = processedOrder.id;
        
        // Order Info Box
        modal.querySelector('#detail-order-id').textContent = processedOrder.id;
        modal.querySelector('#detail-tracking-number').textContent = processedOrder.trackingNumber || '-';
        modal.querySelector('#detail-order-status').innerHTML = getStatusBadgeHTML(processedOrder.status);
        modal.querySelector('#detail-order-date').textContent = formatDisplayDate(processedOrder.date) || '-'; 
        // Shipping date might be on the first raw row if needed, or stored in processedOrder if relevant
        const firstRawRow = orderRawRows.length > 0 ? orderRawRows[0] : {};
        modal.querySelector('#detail-shipping-date').textContent = formatDateTimeFromColumn(firstRawRow['Ngày giờ đẩy đơn sang đvvc']) || '-';
        modal.querySelector('#detail-verification-status').textContent = processedOrder.verificationStatus || '-';
        modal.querySelector('#detail-customer-address').textContent = processedOrder.customerAddress || '-';
        modal.querySelector('#detail-order-notes').textContent = processedOrder.notes || '-'; // Display notes

        // Financial Info Box (Use aggregated values from processedOrder)
        modal.querySelector('#detail-total-revenue').textContent = formatCurrency(processedOrder.netRevenue || 0);
        modal.querySelector('#detail-original-price').textContent = formatCurrency(processedOrder.originalPriceAgg || 0);
        modal.querySelector('#detail-platform-subsidy').textContent = formatCurrency(processedOrder.platformSubsidyAgg || 0);
        modal.querySelector('#detail-aff-fee').textContent = formatCurrency(processedOrder.affFeeAgg || 0);
        modal.querySelector('#detail-aff-name').textContent = processedOrder.affName || '-';
        modal.querySelector('#detail-shipping-fee').textContent = formatCurrency(processedOrder.shippingFeeAgg || 0);
        modal.querySelector('#detail-platform-fee').textContent = formatCurrency(processedOrder.platformFeeAgg || 0);
        modal.querySelector('#detail-xtra-fee').textContent = formatCurrency(processedOrder.xtraFeeAgg || 0);
        modal.querySelector('#detail-flash-sale-fee').textContent = formatCurrency(processedOrder.flashSaleFeeAgg || 0);

        // Products Table (Use processedOrder.products which is already aggregated)
        const productsTableBody = modal.querySelector('#detail-products-table-body');
        productsTableBody.innerHTML = ''; // Clear previous

        if (processedOrder.products && processedOrder.products.length > 0) {
            processedOrder.products.forEach((product, index) => {
                const tableRow = productsTableBody.insertRow();
                const imageHtml = product.imageUrl ? 
                    `<img src="${product.imageUrl}" alt="${product.productName}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px;" onerror="this.style.display='none'">` : // Add onerror handler
                    '';
                // Calculate price per item if possible
                const unitPrice = (product.quantity > 0 && product.revenue > 0) ? (product.revenue / product.quantity) : 0;

                tableRow.innerHTML = `
                    <td>${index + 1}</td>
                    <td>
                        <div class="d-flex align-items-center">
                            ${imageHtml}
                            <span class="ms-2">${product.productName}</span>
                        </div>
                    </td>
                    <td>-</td> <!-- Type column seems unused -->
                    <td>${product.quantity}</td>
                    <td>${formatCurrency(unitPrice)}</td>
                    <td class="text-end">${formatCurrency(product.revenue)}</td>
                `;
            });
        } else {
            const emptyRow = productsTableBody.insertRow();
            emptyRow.innerHTML = `<td colspan="6" class="text-center text-muted py-3">Không có thông tin sản phẩm.</td>`;
        }

        // Show the modal using Bootstrap's JS API
        const modalInstance = bootstrap.Modal.getOrCreateInstance(modal);
        modalInstance.show();

    } catch (error) {
        console.error('Error in showOrderDetail:', error);
        showError(`Lỗi khi hiển thị chi tiết đơn hàng: ${error.message}`);
    }
}

/**
 * Formats a potential date-time string from raw data.
 * @param {string} dateTimeString - Input string (e.g., "08:55 11/04/2025").
 * @returns {string} - Formatted string or original/null.
 */
function formatDateTimeFromColumn(dateTimeString) {
    if (!dateTimeString || typeof dateTimeString !== 'string') return dateTimeString || '-';
    // Basic check if it contains time and date parts
    if (dateTimeString.includes(':') && dateTimeString.includes('/') && dateTimeString.includes(' ')) {
        // Attempt to format nicely, otherwise return original
        try {
            const parts = dateTimeString.trim().split(' ');
            if (parts.length === 2) {
                const time = parts[0];
                const datePart = parts[1];
                const datePieces = datePart.split('/');
                if (datePieces.length === 3) {
                    return `${time} - ${datePieces[0]}/${datePieces[1]}/${datePieces[2]}`; 
                }
            }
        } catch (e) { /* Ignore formatting error, return original below */ }
    } 
    return dateTimeString; // Return original if format is not recognized/parsable
}

// ----- EXCEL EXPORT FUNCTION (using SheetJS for .xlsx) -----
function exportOrdersToExcel(orders, filenamePrefix = 'orders') {
    if (typeof XLSX === 'undefined') {
        showError('Lỗi: Thư viện XLSX (SheetJS) chưa được tải. Không thể xuất file Excel.');
        console.error('SheetJS (XLSX) is not loaded.');
        return;
    }

    if (!orders || orders.length === 0) {
        showError('Không có dữ liệu đơn hàng để xuất.');
        return;
    }

    // Define headers
    const headers = [
        'ID Đơn hàng',
        'Ngày tạo',
        'Mã vận đơn',
        'Trạng thái',
        'Tên sản phẩm',
        'Số lượng',
        'Ghi chú',
        'Tổng doanh thu (VND)'
    ];

    // Prepare data rows for SheetJS (array of arrays)
    const dataForSheet = [];
    orders.forEach(order => {
        if (order.products && order.products.length > 0) {
            order.products.forEach((product, productIndex) => {
                if (productIndex === 0) {
                    // First product of the order: include all order details
                    dataForSheet.push([
                        order.id || 'N/A',
                        order.date ? formatDisplayDate(order.date) : 'N/A',
                        order.trackingNumber || 'N/A',
                        order.status || 'N/A',
                        product.productName || 'N/A',
                        product.quantity || 'N/A',
                        order.notes || '', // Display notes, empty if none
                        order.totalRevenue // Appears only for the first product line of an order
                    ]);
                } else {
                    // Subsequent products of the same order: only product details
                    dataForSheet.push([
                        '', // Blank for ID Đơn hàng
                        '', // Blank for Ngày tạo
                        '', // Blank for Mã vận đơn
                        '', // Blank for Trạng thái
                        product.productName || 'N/A',
                        product.quantity || 'N/A',
                        '', // Blank for Ghi chú
                        ''  // Blank for Tổng doanh thu
                    ]);
                }
            });
        } else {
            // Order with no products listed
            dataForSheet.push([
                order.id || 'N/A',
                order.date ? formatDisplayDate(order.date) : 'N/A',
                order.trackingNumber || 'N/A',
                order.status || 'N/A',
                'N/A', // No product name
                'N/A', // No quantity
                order.notes || '', // Display notes for orders with no products
                order.totalRevenue
            ]);
        }
    });

    // Create worksheet
    // Add headers as the first row in the data array for aoa_to_sheet
    const ws = XLSX.utils.aoa_to_sheet([headers, ...dataForSheet]);

    // Optional: Set column widths (example)
    // ws['!cols'] = [
    //     { wch: 20 }, // ID Đơn hàng
    //     { wch: 12 }, // Ngày tạo
    //     { wch: 20 }, // Mã vận đơn
    //     { wch: 15 }, // Trạng thái
    //     { wch: 50 }, // Sản phẩm
    //     { wch: 15 }  // Tổng doanh thu
    // ];

    // Create workbook
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Danh sách đơn hàng'); // Sheet name

    // Generate filename
    const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, ''); // YYYYMMDD
    const filename = `${filenamePrefix}_${timestamp}.xlsx`;

    // Trigger download
    XLSX.writeFile(wb, filename);

    showToast('Đã xuất danh sách đơn hàng ra file Excel (.xlsx).');
}

// Hàm lấy danh sách đơn đã lọc theo trạng thái, tracking number, và Order ID
function getFilteredOrdersForDisplay() {
    let orders = filterOrdersByStatus(currentFilterStatus);

    // Filter by Tracking Number
    if (currentTrackingFilter && currentTrackingFilter.length >= 2) { // Assuming 2 is a good minimum length for tracking filter
        const trackingFilterStr = currentTrackingFilter.toLowerCase();
        orders = orders.filter(order => (order.trackingNumber || '').toLowerCase().includes(trackingFilterStr));
    }

    // Filter by Tracking Number (from the main table filter input)
    if (mainTableFilterValue && mainTableFilterValue.length > 0) { 
        // mainTableFilterValue is already toLowerCase and trimmed from the input event
        orders = orders.filter(order => {
            const trackingNumberString = (order.trackingNumber || '').toString().toLowerCase(); 
            return trackingNumberString.includes(mainTableFilterValue);
        });
    }
    return orders;
} 
