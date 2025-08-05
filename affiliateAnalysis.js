/**
 * Toggles the display of the analysis row for a specific affiliate.
 * @param {string} affiliateName - The name of the affiliate to analyze.
 * @param {HTMLElement} button - The button element that was clicked.
 */
function toggleAffiliateAnalysis(affiliateName, button) {
    const tableBody = document.getElementById('affiliate-details-table-body');
    const existingAnalysisRow = document.getElementById(`analysis-row-${affiliateName.replace(/\s|\./g, '-')}`);
    const affiliateRow = button.closest('tr');

    // Close any other open analysis rows
    const allAnalysisRows = tableBody.querySelectorAll('.analysis-row');
    allAnalysisRows.forEach(row => {
        if (row.id !== (existingAnalysisRow ? existingAnalysisRow.id : '')) {
            row.remove();
        }
    });
    
    const allAnalyzeButtons = tableBody.querySelectorAll('.btn-analyze.active');
    allAnalyzeButtons.forEach(btn => {
        if (btn !== button) {
            btn.classList.remove('active');
        }
    });


    if (existingAnalysisRow) {
        existingAnalysisRow.remove();
        button.classList.remove('active');
    } else {
        button.classList.add('active');
        const newRow = tableBody.insertRow(affiliateRow.rowIndex);
        newRow.id = `analysis-row-${affiliateName.replace(/\s|\./g, '-')}`;
        newRow.classList.add('analysis-row');

        const cell = newRow.insertCell(0);
        cell.colSpan = 10; // Span all columns
        cell.innerHTML = `<div class="p-3 text-center">Đang tải phân tích...</div>`; // Placeholder

        // Find the affiliate's data
        const affiliateData = allAffiliateDetails.find(aff => aff.name === affiliateName);
        if (affiliateData) {
            // In the next step, we'll render the actual chart and table here.
            // For now, just showing the raw data.
            renderAnalysisContent(cell, affiliateData);
        }
    }
}

/**
 * Renders the detailed analysis content into the provided cell.
 * @param {HTMLElement} cell - The table cell to render content into.
 * @param {Object} affiliateData - The data object for the affiliate.
 */
function renderAnalysisContent(cell, affiliateData) {
    const contentTypes = affiliateData.contentTypes || {};
    const hasContentData = Object.keys(contentTypes).length > 0;

    let tableHtml = '<p class="text-center text-muted">Không có dữ liệu phân tích theo loại nội dung.</p>';
    if (hasContentData) {
        tableHtml = `
            <table class="table table-sm table-bordered table-hover mt-2">
                <thead class="table-light">
                    <tr>
                        <th>Loại Nội Dung</th>
                        <th class="text-end">Số Đơn</th>
                        <th class="text-end">Doanh Thu</th>
                        <th class="text-end">Tổng Hoa Hồng</th>
                    </tr>
                </thead>
                <tbody>
        `;
        for (const [type, data] of Object.entries(contentTypes)) {
            tableHtml += `
                <tr>
                    <td>${type}</td>
                    <td class="text-end">${data.orders.toLocaleString('vi-VN')}</td>
                    <td class="text-end">${formatCurrency(data.revenue)}</td>
                    <td class="text-end">${formatCurrency(data.commission)}</td>
                </tr>
            `;
        }
        tableHtml += '</tbody></table>';
    }

    cell.innerHTML = `
        <div class="analysis-container p-3">
            <div class="row">
                <div class="col-md-7">
                    <h6 class="mb-3">Phân tích theo Loại Nội Dung</h6>
                    ${tableHtml}
                </div>
                <div class="col-md-5">
                     <h6 class="mb-3">Tỷ trọng Doanh thu</h6>
                    <div style="height: 250px; width: 100%;">
                         <canvas id="analysis-chart-${affiliateData.name.replace(/\s|\./g, '-')}"></canvas>
                    </div>
                </div>
            </div>
        </div>
    `;

    if (hasContentData) {
        // Render the chart
        const chartCanvas = document.getElementById(`analysis-chart-${affiliateData.name.replace(/\s|\./g, '-')}`);
        const labels = Object.keys(contentTypes);
        const data = labels.map(label => contentTypes[label].revenue);

        new Chart(chartCanvas, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Doanh thu',
                    data: data,
                    backgroundColor: [
                        'rgba(255, 99, 132, 0.8)',
                        'rgba(54, 162, 235, 0.8)',
                        'rgba(255, 206, 86, 0.8)',
                        'rgba(75, 192, 192, 0.8)',
                        'rgba(153, 102, 255, 0.8)',
                        'rgba(255, 159, 64, 0.8)'
                    ],
                    borderColor: '#fff',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                if (context.parsed !== null) {
                                    label += formatCurrency(context.parsed);
                                }
                                return label;
                            }
                        }
                    }
                }
            }
        });
    }
}
