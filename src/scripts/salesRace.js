// Turns the national sales rows ("year,vehicle,sales") into one frame per
// year of cumulative sales by model, biggest first.
export function raceFrames(rows) {
    const byYear = new Map();
    rows.slice(1).forEach((row) => {
        const [year, vehicle, sales] = row.split(',');
        const count = Number(sales);
        if (!vehicle || !Number.isFinite(count) || !Number(year)) return;
        if (!byYear.has(Number(year))) byYear.set(Number(year), []);
        byYear.get(Number(year)).push([vehicle, count]);
    });

    const running = new Map();
    return [...byYear.keys()].sort((a, b) => a - b).map((year) => {
        byYear.get(year).forEach(([vehicle, count]) => {
            running.set(vehicle, (running.get(vehicle) || 0) + count);
        });
        const bars = [...running.entries()]
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
        return { year, bars };
    });
}
