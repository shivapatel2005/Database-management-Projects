document.addEventListener('DOMContentLoaded', () => {
    // Chart Configurations
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = 'Inter';
    
    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 0 },
        plugins: { legend: { display: false } },
        scales: {
            x: { 
                display: false, // hide x-axis labels for real-time look
                grid: { display: false }
            },
            y: { 
                min: 0, 
                max: 100,
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                border: { display: false }
            }
        },
        elements: {
            point: { radius: 0 }
        }
    };

    // CPU Chart Setup
    const cpuCtx = document.getElementById('cpuChart').getContext('2d');
    const cpuGradient = cpuCtx.createLinearGradient(0, 0, 0, 300);
    cpuGradient.addColorStop(0, 'rgba(59, 130, 246, 0.5)');
    cpuGradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');
    
    const cpuChart = new Chart(cpuCtx, {
        type: 'line',
        data: {
            labels: Array(50).fill(''),
            datasets: [{
                data: Array(50).fill(null),
                borderColor: '#3b82f6',
                backgroundColor: cpuGradient,
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: commonOptions
    });

    // Memory Chart Setup
    const memCtx = document.getElementById('memoryChart').getContext('2d');
    const memGradient = memCtx.createLinearGradient(0, 0, 0, 300);
    memGradient.addColorStop(0, 'rgba(139, 92, 246, 0.5)');
    memGradient.addColorStop(1, 'rgba(139, 92, 246, 0.0)');

    const memChart = new Chart(memCtx, {
        type: 'line',
        data: {
            labels: Array(50).fill(''),
            datasets: [{
                data: Array(50).fill(null),
                borderColor: '#8b5cf6',
                backgroundColor: memGradient,
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: commonOptions
    });

    // WebSocket Logic
    const connectionPulse = document.getElementById('connection-pulse');
    const connectionStatus = document.getElementById('connection-status');
    const cpuValue = document.getElementById('cpu-value');
    const memoryValue = document.getElementById('memory-value');
    const anomalyStatus = document.getElementById('anomaly-status');
    const anomaliesBody = document.getElementById('anomalies-body');
    const anomalyCountBadge = document.getElementById('anomaly-count');
    
    let isConnected = false;
    let anomalyCount = 0;
    let anomalyClearTimer = null;

    function connectDataStream() {
        const ws = new WebSocket('ws://127.0.0.1:8000/ws');

        ws.onopen = () => {
            isConnected = true;
            connectionPulse.className = 'pulse connected';
            connectionStatus.textContent = 'Live';
        };

        ws.onclose = () => {
            isConnected = false;
            connectionPulse.className = 'pulse disconnected';
            connectionStatus.textContent = 'Disconnected... Retrying';
            setTimeout(connectDataStream, 3000);
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                updateDashboard(data);
            } catch (e) {
                console.error("Parse error:", e);
            }
        };
    }

    function updateDashboard(data) {
        const { timestamp, cpu_usage, memory_usage, is_anomaly } = data;

        // Update Text Values
        cpuValue.textContent = `${cpu_usage.toFixed(2)}%`;
        memoryValue.textContent = `${memory_usage.toFixed(2)}%`;

        // Update Charts
        updateChart(cpuChart, cpu_usage);
        updateChart(memChart, memory_usage);

        // Handle Anomaly
        if (is_anomaly) {
            triggerAnomalyAlert(data);
        }
    }

    function updateChart(chart, value) {
        const dataArr = chart.data.datasets[0].data;
        dataArr.push(value);
        if (dataArr.length > 50) {
            dataArr.shift();
        }
        chart.update();
    }

    function triggerAnomalyAlert(data) {
        // UI Indicators
        anomalyStatus.textContent = "ANOMALY DETECTED";
        anomalyStatus.className = "value status-danger";
        document.getElementById('cpu-card').style.borderColor = "var(--danger)";
        document.getElementById('cpu-card').style.boxShadow = "0 0 20px rgba(239, 68, 68, 0.4)";
        
        // Count
        anomalyCount++;
        anomalyCountBadge.textContent = anomalyCount;

        // Add to table
        const emptyState = document.querySelector('.empty-state');
        if (emptyState) emptyState.remove();

        const tr = document.createElement('tr');
        tr.className = 'anomaly-row';
        
        const dateStr = new Date(data.timestamp).toLocaleTimeString();
        tr.innerHTML = `
            <td>${dateStr}</td>
            <td style="color: var(--danger); font-weight: bold">${data.cpu_usage.toFixed(2)}%</td>
            <td>${data.memory_usage.toFixed(2)}%</td>
        `;

        anomaliesBody.insertBefore(tr, anomaliesBody.firstChild);
        
        // Keep max 20 rows
        if (anomaliesBody.children.length > 20) {
            anomaliesBody.lastChild.remove();
        }

        // Reset aesthetic after delay
        if (anomalyClearTimer) clearTimeout(anomalyClearTimer);
        
        anomalyClearTimer = setTimeout(() => {
            anomalyStatus.textContent = "NORMAL";
            anomalyStatus.className = "value status-normal";
            document.getElementById('cpu-card').style.borderColor = "var(--border-color)";
            document.getElementById('cpu-card').style.boxShadow = "none";
        }, 5000);
    }

    // Start connection
    connectDataStream();
});
