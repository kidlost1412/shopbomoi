/**
 * @OnlyCurrentDoc
 */

// =======================================================================
// HÀM 1: CẬP NHẬT THÔNG TIN AFFILIATE (Phí vào cột S, Tên vào cột T)
// =======================================================================

/**
 * Hàm cập nhật thông tin phí và tên Affiliate từ sheet "donaff" sang sheet "PosSheets(mẫu mới nhất)"
 * Tự động tính lại toàn bộ dữ liệu mỗi khi chạy
 */
function updateAffiliateInfo() {
  try {
    Logger.log("--- Bắt đầu updateAffiliateInfo ---");
    // Lấy spreadsheet hiện tại và các sheet cần thiết
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tikTokSheet = ss.getSheetByName("PosSheets(mẫu mới nhất)");
    const donaffSheet = ss.getSheetByName("donaff");

    if (!tikTokSheet || !donaffSheet) {
      throw new Error("Không tìm thấy sheet 'PosSheets(mẫu mới nhất)' hoặc 'donaff'");
    }

    // Lấy dữ liệu từ cả hai sheet
    const tikTokData = tikTokSheet.getDataRange().getValues();
    const tikTokHeaders = tikTokData[0]; // Lấy hàng tiêu đề
    const donaffData = donaffSheet.getDataRange().getValues();

    // Xác định vị trí cột phí aff và tên aff trong sheet TikTok (1-based)
    const phiAffColumnIndex = 19; // Cột S
    const tenAffColumnIndex = 20; // Cột T
    Logger.log(`Cột đích: Phí AFF (S) = ${phiAffColumnIndex}, Tên AFF (T) = ${tenAffColumnIndex}`);

    // Xây dựng bảng băm từ sheet donaff
    Logger.log("Đang xử lý dữ liệu từ sheet donaff...");
    const donaffMap = {};
    // Giả định cột trong donaff (0-based)
    const donaffOrderIdCol = 0;   // Cột A - ID đơn hàng
    const donaffAffNameCol = 12;  // Cột M - Tên affiliate
    const donaffColU = 20;        // Cột U
    const donaffColY = 24;        // Cột Y

    for (let i = 1; i < donaffData.length; i++) {  // Bỏ qua hàng tiêu đề
      const orderId = donaffData[i][donaffOrderIdCol];
      if (!orderId) continue;

      const affName = donaffData[i][donaffAffNameCol] || "";
      let colUValue = parseRevenueValue(donaffData[i][donaffColU] || 0);
      let colYValue = parseRevenueValue(donaffData[i][donaffColY] || 0);

      if (!donaffMap[orderId]) {
        donaffMap[orderId] = {
          totalValue: 0, // Đây sẽ là giá trị cho Cột S (Phí AFF)
          affName: affName
        };
      }

      // Cộng giá trị cho Phí AFF (Cột S)
      // *** LƯU Ý QUAN TRỌNG: Logic tính Phí AFF (Cột S) ở đây có thể cần xem lại ***
      // Hiện tại đang cộng cột U và Y từ donaff. Có đúng không?
      // Nếu bạn muốn lấy trực tiếp giá trị phí AFF từ cột nào đó trong donaff, hãy sửa lại đây.
      donaffMap[orderId].totalValue += (colUValue + colYValue); // <<=== KIỂM TRA LẠI LOGIC NÀY

      // Cập nhật tên aff
      if (affName && (!donaffMap[orderId].affName || donaffMap[orderId].affName === "")) {
        donaffMap[orderId].affName = affName;
      }
    }
    Logger.log(`Đã tạo map từ ${Object.keys(donaffMap).length} bản ghi trong donaff.`);

    // Cập nhật dữ liệu vào sheet tiktok
    Logger.log("Đang chuẩn bị cập nhật cột S và T vào sheet PosSheets(mẫu mới nhất)...");
    const phiAffValues = []; // Dữ liệu cho cột S
    const tenAffValues = []; // Dữ liệu cho cột T
    let updatedCount = 0;
    const posOrderIdCol = 0; // Cột A trong PosSheets

    for (let i = 1; i < tikTokData.length; i++) {  // Bỏ qua hàng tiêu đề
      const orderId = tikTokData[i][posOrderIdCol];
      let phiAffVal = "";
      let tenAffVal = "";

      if (orderId && donaffMap[orderId]) {
        phiAffVal = donaffMap[orderId].totalValue;
        tenAffVal = donaffMap[orderId].affName;
        if (phiAffVal !== "" || tenAffVal !== "") {
           updatedCount++;
        }
      }
      phiAffValues.push([phiAffVal === 0 ? "" : phiAffVal]); // Để trống nếu là 0
      tenAffValues.push([tenAffVal]);
    }
    Logger.log(`Chuẩn bị cập nhật ${updatedCount} đơn hàng có dữ liệu affiliate.`);

    // Batch update
    if (phiAffValues.length > 0) {
      try {
        Logger.log(`Thực hiện ghi ${phiAffValues.length} giá trị vào cột S và T...`);
        // Cập nhật cột S - Phí aff
        tikTokSheet.getRange(2, phiAffColumnIndex, phiAffValues.length, 1).setValues(phiAffValues);
        // Cập nhật cột T - Tên aff
        tikTokSheet.getRange(2, tenAffColumnIndex, tenAffValues.length, 1).setValues(tenAffValues);
        Logger.log(`==> Hoàn tất cập nhật cột S và T.`);
      } catch (e) {
        Logger.log(`Lỗi khi batch update cột S, T: ${e.message}`);
        // Có thể thêm logic cập nhật từng dòng ở đây nếu cần backup
        throw e; // Ném lỗi để hàm updateAllFees bắt
      }
    } else {
       Logger.log("Không có dữ liệu để cập nhật cho cột S, T.");
    }

    Logger.log("--- Kết thúc updateAffiliateInfo ---");
    return `Cập nhật thông tin Affiliate hoàn tất. Đã xử lý ${updatedCount} đơn hàng.`;
  } catch (error) {
    Logger.log("Lỗi trong updateAffiliateInfo: " + error.message);
    Logger.log("Stack trace: " + error.stack);
    // Ném lỗi ra ngoài để hàm gọi (updateAllFees) có thể bắt
    throw new Error("Lỗi khi cập nhật thông tin Affiliate: " + error.message);
  }
}


// =======================================================================
// HÀM 2: TÍNH TOÁN CÁC PHÍ (U, V, W, Y, Z) VÀ TIỀN THỰC NHẬN (AA)
// =======================================================================

/**
 * Hàm tính toán các khoản phí và cập nhật vào các cột tương ứng (TRỪ CỘT AB)
 * Cách tính:
 * - Cột U (tiền spf ship): Cột N * 6% (không tính cho đơn hoàn/huỷ)
 * - Cột V (tiền phí 4%): Cột N * 4% (sau 1/4/2025) hoặc Cột N * 3% (trước 1/4/2025)
 * - Cột W (tiền phí 5%): Cột O * 5%
 * - Cột Y (phí xtra): Cột N * 2%
 * - Cột Z (phí flash sale): Cột N * 1%
 * - Cột AA (tiền thực nhận): Lấy từ sheet codtiktok cột F nếu tìm thấy mã đơn
 */
function calculateFees() {
  try {
    Logger.log("--- Bắt đầu calculateFees (tính U, V, W, Y, Z, AA) ---");
    // Lấy spreadsheet hiện tại và các sheet cần thiết
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tikTokSheet = ss.getSheetByName("PosSheets(mẫu mới nhất)");
    const codTikTokSheet = ss.getSheetByName("codtiktok");

    if (!tikTokSheet) {
      throw new Error("Không tìm thấy sheet 'PosSheets(mẫu mới nhất)'");
    }

    // Lấy dữ liệu từ sheet chính
    const tikTokData = tikTokSheet.getDataRange().getValues();

    // Các vị trí cột nguồn (0-based indexing)
    const idColumnIndex = 0;             // A - ID
    const statusColumnIndex = 2;         // C - Trạng thái
    const dateColumnIndex = 7;           // H - Ngày tạo đơn
    const revenueNColumnIndex = 13;      // N - Doanh thu chưa trừ phí sàn
    const revenueOColumnIndex = 14;      // O - Tiền thanh toán thực tế

    // Vị trí cột đích (1-based indexing cho getRange())
    const shipFeeUColumnIndex = 21;      // U - tiền spf ship
    const fee4PctColumnIndex = 22;       // V - tiền phí 4%/3%
    const fee5PctColumnIndex = 23;       // W - tiền phí 5%
    // Cột X (24) không được tính ở đây
    const extraFeeColumnIndex = 25;      // Y - phí xtra
    const flashSaleFeeColumnIndex = 26;  // Z - phí flash sale
    const netRevenueColumnIndex = 27;    // AA - tiền thực nhận
    // Cột AB (28) KHÔNG được tính/cập nhật trong hàm này

    // Ngày chuyển đổi phí từ 3% sang 4%
    const feeChangeDate = new Date("2025-04-01");

    // Xây dựng bảng băm từ sheet codtiktok chỉ để lấy Cột F (tiền thực nhận)
    const codTikTokMap_NetRevenue = {};
    if (codTikTokSheet) {
      const codTikTokData = codTikTokSheet.getDataRange().getValues();
      const codOrderIdColIndex = 0; // Giả sử Cột A là Mã đơn hàng
      const codNetRevenueColIndex = 5; // Giả sử Cột F là Tổng số tiền thanh toán
      Logger.log(`Đọc sheet codtiktok để lấy Tiền thực nhận (Cột ${codNetRevenueColIndex + 1})`);
      for (let i = 1; i < codTikTokData.length; i++) {
        const orderId = codTikTokData[i][codOrderIdColIndex];
        if (!orderId) continue;
        const netRevenue = parseRevenueValue(codTikTokData[i][codNetRevenueColIndex] || "");
        codTikTokMap_NetRevenue[orderId] = (netRevenue && netRevenue !== 0) ? netRevenue : "";
      }
      Logger.log(`Đã tạo map Tiền thực nhận từ ${Object.keys(codTikTokMap_NetRevenue).length} bản ghi codtiktok.`);
    } else {
      Logger.log("WARN: Không tìm thấy sheet 'codtiktok'. Cột AA sẽ không được cập nhật.`");
    }

    // Các trạng thái đơn hoàn/huỷ không tính phí ship (Cột U)
    const canceledStatusList = ["Đã hoàn", "Đang hoàn", "Đã huỷ"];

    // Chuẩn bị dữ liệu cho batch update
    const updateDataBatch_UVW = []; // Cho cột U, V, W
    const updateDataBatch_YZAA = []; // Cho cột Y, Z, AA

    Logger.log("Đang tính toán phí cho từng dòng...");
    for (let i = 1; i < tikTokData.length; i++) {  // Bỏ qua hàng tiêu đề
      const rowData = tikTokData[i];
      const orderId = rowData[idColumnIndex];

      if (!orderId) { // Bỏ qua dòng không có ID
        updateDataBatch_UVW.push(["", "", ""]);
        updateDataBatch_YZAA.push(["", "", ""]);
        continue;
      }

      // Lấy dữ liệu cần thiết
      const status = String(rowData[statusColumnIndex] || "");
      const revenueN = parseRevenueValue(rowData[revenueNColumnIndex]);
      const revenueO = parseRevenueValue(rowData[revenueOColumnIndex]);
      const orderDate = parseDate(rowData[dateColumnIndex]);
      const isCanceledOrder = canceledStatusList.some(s => status.includes(s));
      const isCompletedOrder = status.includes("Đã nhận"); // Kiểm tra trạng thái "Đã nhận"

      // --- Tính các giá trị ---
      // Cột U
      let shipFeeU = 0;
      if (!isCanceledOrder && revenueN > 0) {
        shipFeeU = Math.round(revenueN * 0.06);
      }
      // Cột V
      let platformFee4Pct = 0;
      if (revenueN > 0) {
        if (orderDate && orderDate >= feeChangeDate) {
          platformFee4Pct = Math.round(revenueN * 0.04);
        } else {
          platformFee4Pct = Math.round(revenueN * 0.03);
        }
      }
      // Cột W - Chỉ tính khi trạng thái là "Đã nhận"
      let platformFee5Pct = 0;
      if (isCompletedOrder && revenueO > 0) {
        platformFee5Pct = Math.round(revenueO * 0.05);
      }
      // Cột Y
      const extraFee = revenueN > 0 ? Math.round(revenueN * 0.02) : 0;
      // Cột Z
      const flashSaleFee = revenueN > 0 ? Math.round(revenueN * 0.01) : 0;
      // Cột AA (từ codtiktok)
      const netRevenueAA = codTikTokMap_NetRevenue[orderId] || "";

      // Thêm dữ liệu vào các batch
      updateDataBatch_UVW.push([shipFeeU === 0 ? "" : shipFeeU, platformFee4Pct === 0 ? "" : platformFee4Pct, platformFee5Pct === 0 ? "" : platformFee5Pct]);
      updateDataBatch_YZAA.push([extraFee === 0 ? "" : extraFee, flashSaleFee === 0 ? "" : flashSaleFee, netRevenueAA]);
    }

    // --- Thực hiện Batch Update ---
    if (updateDataBatch_UVW.length > 0) {
      Logger.log(`Bắt đầu cập nhật ${updateDataBatch_UVW.length} dòng cho các cột U, V, W, Y, Z, AA.`);
      try {
        // Cập nhật cột U, V, W
        Logger.log(`Cập nhật cột ${shipFeeUColumnIndex} đến ${fee5PctColumnIndex} (U, V, W)`);
        tikTokSheet.getRange(2, shipFeeUColumnIndex, updateDataBatch_UVW.length, 3).setValues(updateDataBatch_UVW);
        Logger.log(`==> OK: Cập nhật cột U, V, W.`);

        // Cập nhật cột Y, Z, AA
        Logger.log(`Cập nhật cột ${extraFeeColumnIndex} đến ${netRevenueColumnIndex} (Y, Z, AA)`);
        tikTokSheet.getRange(2, extraFeeColumnIndex, updateDataBatch_YZAA.length, 3).setValues(updateDataBatch_YZAA); // 3 cột
        Logger.log(`==> OK: Cập nhật cột Y, Z, AA.`);

      } catch (e) {
         Logger.log(`Lỗi trong quá trình batch update (U-AA): ${e.message}`);
         throw e; // Ném lỗi
      }
      Logger.log(`Hoàn tất cập nhật ${updateDataBatch_UVW.length} dòng.`);
    } else {
      Logger.log("Không có dữ liệu để cập nhật cho các cột U-AA.");
    }
    Logger.log("--- Kết thúc calculateFees ---");
    return `Cập nhật thành công! Đã tính phí (trừ AB) cho ${updateDataBatch_UVW.length} đơn hàng.`;
  } catch (error) {
    Logger.log("Lỗi trong calculateFees: " + error.message);
    Logger.log("Stack trace: " + error.stack);
    // Ném lỗi ra ngoài
    throw new Error("Lỗi khi tính toán phí (trừ AB): " + error.message);
  }
}

// =======================================================================
// HÀM 3: CẬP NHẬT CỘT AB (Phí ship shop chịu) TỪ CODTICKTOK
// =======================================================================

/**
 * Cập nhật Cột AB ('tiền ship shop chịu') trong sheet 'PosSheets(mẫu mới nhất)'
 * bằng cách tra cứu giá trị từ Cột P ('Phí vận chuyển của người bán') trong sheet 'codtiktok'.
 */
function updateSellerShippingFee_AB() {
  try {
    Logger.log("--- Bắt đầu updateSellerShippingFee_AB ---");
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const posSheet = ss.getSheetByName("PosSheets(mẫu mới nhất)");
    const codSheet = ss.getSheetByName("codtiktok");

    if (!posSheet) {
      throw new Error("Không tìm thấy sheet 'PosSheets(mẫu mới nhất)'");
    }
    if (!codSheet) {
      throw new Error("Không tìm thấy sheet 'codtiktok'");
    }

    Logger.log("Đang đọc dữ liệu từ sheet codtiktok...");

    // Đọc dữ liệu từ codtiktok và tạo map tra cứu
    const codData = codSheet.getDataRange().getValues();
    const codMap = {};
    // Giả định các cột trong codtiktok (0-based index):
    const codOrderIdCol = 0; // Cột A
    const codSellerShippingFeeCol = 15; // Cột P

    Logger.log(`Sheet codtiktok: Cột ID = ${codOrderIdCol + 1}, Cột Phí Ship Shop Chịu = ${codSellerShippingFeeCol + 1}`);

    for (let i = 1; i < codData.length; i++) { // Bỏ qua header
      const orderId = codData[i][codOrderIdCol];
      if (orderId) {
        // Lưu giá trị phí ship, để trống nếu không có hoặc bằng 0
        const fee = parseRevenueValue(codData[i][codSellerShippingFeeCol]);
        codMap[orderId] = (fee && fee !== 0) ? fee : ""; // Lưu chuỗi rỗng nếu không có phí
      }
    }
    Logger.log(`Đã tạo map từ ${Object.keys(codMap).length} bản ghi trong codtiktok.`);

    // Đọc dữ liệu từ PosSheets
    const posData = posSheet.getDataRange().getValues();
    // Xác định cột trong PosSheets (0-based index cho data, 1-based cho getRange):
    const posOrderIdCol = 0; // Cột A
    const posTargetColAB = 28; // Cột AB (1-based index)

    Logger.log(`Sheet PosSheets: Cột ID = ${posOrderIdCol + 1}, Cột đích AB = ${posTargetColAB}`);

    // Chuẩn bị dữ liệu cập nhật cho cột AB
    const updateValuesAB = [];
    let updatedCount = 0;
    let notFoundCount = 0;

    for (let i = 1; i < posData.length; i++) { // Bỏ qua header
      const orderId = posData[i][posOrderIdCol];
      let valueToUpdate = ""; // Giá trị mặc định là trống

      if (orderId && codMap.hasOwnProperty(orderId)) {
        valueToUpdate = codMap[orderId];
        if (valueToUpdate !== "") { // Chỉ đếm nếu thực sự có giá trị phí
           updatedCount++;
        }
      } else if (orderId) {
          notFoundCount++;
      }
      updateValuesAB.push([valueToUpdate]); // setValues cần mảng 2 chiều
    }

    Logger.log(`Chuẩn bị cập nhật cột AB: ${updatedCount} giá trị được tìm thấy, ${notFoundCount} ID không khớp.`);

    // Thực hiện batch update cho cột AB
    if (updateValuesAB.length > 0) {
       Logger.log(`Thực hiện ghi ${updateValuesAB.length} giá trị vào cột AB...`);
       posSheet.getRange(2, posTargetColAB, updateValuesAB.length, 1).setValues(updateValuesAB);
       Logger.log("==> Hoàn tất cập nhật cột AB.`");
    } else {
       Logger.log("Không có dữ liệu để cập nhật cho cột AB.`");
    }
    Logger.log("--- Kết thúc updateSellerShippingFee_AB ---");
    return `Cập nhật Cột AB hoàn tất. ${updatedCount} giá trị đã được điền.`;

  } catch (error) {
    Logger.log("Lỗi trong updateSellerShippingFee_AB: " + error.message);
    Logger.log("Stack trace: " + error.stack);
    // Ném lỗi ra ngoài
    throw new Error("Lỗi khi cập nhật phí ship shop chịu (Cột AB): " + error.message);
  }
}


// =======================================================================
// HÀM HELPER (Parse giá trị và ngày tháng)
// =======================================================================

/**
 * Chuyển đổi chuỗi doanh thu/phí thành số.
 * Xử lý cả dấu phẩy và dấu chấm.
 * Trả về 0 nếu không hợp lệ.
 */
function parseRevenueValue(value) {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === 'number') return value;

  let cleanedString = String(value).replace(/[^\d,.-]/g, ''); // Giữ lại dấu thập phân và dấu trừ

  // Xử lý trường hợp có cả '.' và ',' (ví dụ: 1.234,56)
  const dotCount = (cleanedString.match(/\./g) || []).length;
  const commaCount = (cleanedString.match(/,/g) || []).length;

  if (dotCount > 0 && commaCount > 0) {
    // Nếu dấu '.' đứng trước dấu ',', giả định '.' là phân cách nghìn
    if (cleanedString.lastIndexOf('.') < cleanedString.lastIndexOf(',')) {
      cleanedString = cleanedString.replace(/\./g, ''); // Bỏ dấu '.'
      cleanedString = cleanedString.replace(',', '.'); // Đổi dấu ',' thành '.' thập phân
    } else {
      // Ngược lại, giả định ',' là phân cách nghìn
      cleanedString = cleanedString.replace(/,/g, ''); // Bỏ dấu ','
      // Dấu '.' đã là thập phân
    }
  } else if (commaCount > 0) {
     // Nếu chỉ có dấu ',', coi đó là thập phân
     cleanedString = cleanedString.replace(',', '.');
  } else if (dotCount > 1) {
     // Nếu có nhiều dấu '.', giả định là phân cách nghìn, bỏ hết
     cleanedString = cleanedString.replace(/\./g, '');
  }
  // Trường hợp chỉ có 1 dấu '.' thì giữ nguyên làm thập phân

  const result = parseFloat(cleanedString);
  return isNaN(result) ? 0 : result;
}

/**
 * Chuyển đổi chuỗi ngày thành đối tượng Date.
 * Ưu tiên định dạng DD/MM/YYYY.
 * Trả về null nếu không hợp lệ.
 */
function parseDate(dateString) {
  if (!dateString) return null;
  if (dateString instanceof Date) return dateString; // Nếu đã là Date object

  try {
    let dateStr = String(dateString).trim();

    // Ưu tiên kiểm tra DD/MM/YYYY
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10); // Month is 1-based here
        const year = parseInt(parts[2], 10);
        // Kiểm tra tính hợp lệ cơ bản và ưu tiên DD/MM/YYYY
        if (!isNaN(day) && !isNaN(month) && !isNaN(year) && year > 1000 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
           // Tạo Date object (month trong new Date là 0-based)
           const d = new Date(year, month - 1, day);
           // Kiểm tra lại xem Date object có đúng không (tránh ngày không tồn tại như 31/02)
           if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
             return d;
           }
        }
      }
    }

    // Thử với các định dạng khác mà new Date() có thể hiểu (YYYY-MM-DD, MM/DD/YYYY...)
    const timestamp = Date.parse(dateStr);
    if (!isNaN(timestamp)) {
      return new Date(timestamp);
    }

  } catch (e) {
    Logger.log(`Lỗi khi parse ngày "${dateString}": ${e.message}`);
  }

  Logger.log(`Không thể parse ngày: "${dateString}"`);
  return null; // Trả về null nếu không parse được
}


// =======================================================================
// HÀM CHÍNH: Chạy tất cả các cập nhật
// =======================================================================

/**
 * HÀM CHÍNH: Tính toán và cập nhật tất cả các loại phí và thông tin
 * Hàm này được thiết kế để chạy với trigger hoặc chạy thủ công
 * Thực hiện cả việc cập nhật thông tin affiliate, tính toán phí (trừ AB), và cập nhật phí ship shop chịu (AB)
 */
function updateAllFees() {
  const startTime = new Date();
  Logger.log(`>>> BẮT ĐẦU updateAllFees lúc ${startTime.toLocaleTimeString()} <<<`);
  let results = [];
  let hasError = false;

  try {
    // Bước 1: Cập nhật thông tin affiliate (Cột S, T)
    const affResult = updateAffiliateInfo();
    results.push(`1. Affiliate Info: ${affResult}`);
    Logger.log(`   Kết quả updateAffiliateInfo: ${affResult}`);
  } catch (error) {
    results.push(`1. LỖI Affiliate Info: ${error.message}`);
    Logger.log(`   LỖI updateAffiliateInfo: ${error.message}`);
    hasError = true;
  }

  try {
    // Bước 2: Tính toán các khoản phí (Cột U, V, W, Y, Z, AA)
    const feesResult = calculateFees();
    results.push(`2. Calculate Fees (U-AA): ${feesResult}`);
    Logger.log(`   Kết quả calculateFees: ${feesResult}`);
  } catch (error) {
    results.push(`2. LỖI Calculate Fees (U-AA): ${error.message}`);
    Logger.log(`   LỖI calculateFees: ${error.message}`);
    hasError = true;
  }

  try {
    // Bước 3: Cập nhật phí ship shop chịu (Cột AB)
    const sellerShippingResult = updateSellerShippingFee_AB();
    results.push(`3. Update Seller Shipping Fee (AB): ${sellerShippingResult}`);
    Logger.log(`   Kết quả updateSellerShippingFee_AB: ${sellerShippingResult}`);
  } catch (error) {
    results.push(`3. LỖI Update Seller Shipping Fee (AB): ${error.message}`);
    Logger.log(`   LỖI updateSellerShippingFee_AB: ${error.message}`);
    hasError = true;
  }

  const endTime = new Date();
  const duration = (endTime.getTime() - startTime.getTime()) / 1000; // Duration in seconds
  Logger.log(`>>> KẾT THÚC updateAllFees lúc ${endTime.toLocaleTimeString()} (Tổng thời gian: ${duration.toFixed(2)} giây) <<<`);
  Logger.log(`   Tóm tắt kết quả:\n - ${results.join('\n - ')}`);

  // Hiển thị thông báo kết quả cho người dùng
  const finalMessage = `Quá trình cập nhật hoàn tất sau ${duration.toFixed(1)} giây.\n\n${results.join('\n')}`;
  SpreadsheetApp.getUi().alert(hasError ? "Cập nhật có lỗi!" : "Cập nhật hoàn tất!", finalMessage, SpreadsheetApp.getUi().ButtonSet.OK);

  return finalMessage; // Trả về chuỗi kết quả
}
