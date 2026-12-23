import salesRows from '../../data/10567_pev_sales';

// National plug-in vehicle sales by model (US DOE AFDC), summed across
// every year in the data file. Rows look like "2019,Tesla Model 3,154840".
export function totalSalesByModel(rows) {
    const totals = new Map();
    rows.slice(1).forEach((row) => {
        const [, vehicle, sales] = row.split(',');
        const count = Number(sales);
        if (!vehicle || !Number.isFinite(count)) return;
        totals.set(vehicle, (totals.get(vehicle) || 0) + count);
    });
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

class Bargraph {
    constructor(state) {
        this.state = state;
        this.drawBargraph();
    }

    drawBargraph() {
        const canvas = document.getElementById('bar-chart');
        const sorted = totalSalesByModel(salesRows);
        const gradient = canvas.getContext('2d').createLinearGradient(0, 0, canvas.offsetWidth || 900, 0);
        gradient.addColorStop(0, 'rgba(139, 124, 255, 0.85)');
        gradient.addColorStop(1, 'rgba(46, 230, 255, 0.95)');

        const text = '#8b9bb8';
        const font = "'Space Grotesk', system-ui, sans-serif";

        new Chart(canvas, {
            type: 'horizontalBar',
            data: {
                labels: sorted.map(([name]) => name),
                datasets: [{
                    label: 'Number of Sales',
                    backgroundColor: gradient,
                    hoverBackgroundColor: '#2ee6ff',
                    barThickness: 10,
                    data: sorted.map(([, sales]) => sales),
                }],
            },
            options: {
                maintainAspectRatio: false,
                legend: { display: false },
                tooltips: {
                    backgroundColor: 'rgba(10, 16, 28, 0.95)',
                    borderColor: 'rgba(46, 230, 255, 0.4)',
                    borderWidth: 1,
                    titleFontFamily: font,
                    bodyFontFamily: font,
                    callbacks: {
                        label: (item) => ` ${Number(item.xLabel).toLocaleString('en-US')} sold`,
                    },
                },
                scales: {
                    xAxes: [{
                        gridLines: { color: 'rgba(139, 155, 184, 0.12)', zeroLineColor: 'rgba(139, 155, 184, 0.3)' },
                        ticks: {
                            fontColor: text,
                            fontFamily: font,
                            beginAtZero: true,
                            callback: (value) => Number(value).toLocaleString('en-US'),
                        },
                    }],
                    yAxes: [{
                        gridLines: { display: false },
                        ticks: { fontColor: text, fontFamily: font, fontSize: 11 },
                    }],
                },
            },
        });
    }
}

export default Bargraph;
