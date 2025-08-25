function showGraph() {
    const svg = d3.select("#repere");
    svg.selectAll("*").remove();

    const width = +svg.attr("width");
    const height = +svg.attr("height");
    const margin = 40;
    const plotWidth = width - 2 * margin;
    const plotHeight = height - 2 * margin;

    const contraintes = Array.from(document.querySelectorAll(".constraint")).map(row => ({
        a: parseFloat(row.querySelector(".a").value),
        b: parseFloat(row.querySelector(".b").value),
        e: parseFloat(row.querySelector(".e").value),
        sign: row.querySelector(".sign").value
    }));

    const echelle = calculerEchelle(contraintes);
    const maxValRaw = Math.max(...contraintes.map(c => Math.max(
        c.a !== 0 ? Math.abs(c.e / c.a) : 0,
        c.b !== 0 ? Math.abs(c.e / c.b) : 0
    )));
    const maxVal = Math.ceil(maxValRaw / echelle) * echelle;

    const tickStep = maxVal <= 100 ? 10 : maxVal <= 1000 ? 100 : 1000;

    const x = d3.scaleLinear().domain([0, maxVal]).range([margin, width - margin]);
    const y = d3.scaleLinear().domain([0, maxVal]).range([height - margin, margin]);

    const xAxis = d3.axisBottom(x).ticks(maxVal / tickStep).tickFormat(d3.format("d"));
    const yAxis = d3.axisLeft(y).ticks(maxVal / tickStep).tickFormat(d3.format("d"));

    svg.append("g")
        .attr("transform", `translate(0,${height - margin})`)
        .call(xAxis);
    svg.append("g")
        .attr("transform", `translate(${margin},0)`)
        .call(yAxis);

    svg.append("text")
        .attr("x", width - margin)
        .attr("y", height - 10)
        .attr("text-anchor", "end")
        .text("x₁");

    svg.append("text")
        .attr("x", 5)
        .attr("y", margin - 10)
        .text("x₂");

    const legende = document.getElementById("legende");
    legende.innerHTML = "";

    contraintes.forEach(({ a, b, e, sign }, index) => {
        const color = getRandomColor();
        const points = [];

        if (b !== 0) {
            const y1 = e / b;
            const y2 = (e - a * maxVal) / b;
            points.push([0, y1], [maxVal, y2]);
        } else if (a !== 0) {
            const xVal = e / a;
            points.push([xVal, 0], [xVal, maxVal]);
        }

        svg.append("line")
            .attr("x1", x(points[0][0]))
            .attr("y1", y(points[0][1]))
            .attr("x2", x(points[1][0]))
            .attr("y2", y(points[1][1]))
            .attr("stroke", color)
            .attr("stroke-width", 2);

        // CORRECTION DU CÔTÉ À HACHURER
        const dx = points[1][0] - points[0][0];
        const dy = points[1][1] - points[0][1];
        const normalX = -dy;
        const normalY = dx;
        const eps = 0.1;

        const testX = points[0][0] + normalX * eps;
        const testY = points[0][1] + normalY * eps;
        const testVal = a * testX + b * testY;
        const hachureSide = (sign === "<=") ? (testVal <= e) : (testVal >= e);

        let polygon;
        if (b !== 0) {
            const y1 = e / b;
            const y2 = (e - a * maxVal) / b;
            if (hachureSide) {
                polygon = [[x(0), y(0)], [x(maxVal), y(0)], [x(maxVal), y(y2)], [x(0), y(y1)]];
            } else {
                polygon = [[x(0), y(y1)], [x(maxVal), y(y2)], [x(maxVal), y(maxVal)], [x(0), y(maxVal)]];
            }
        } else {
            const xVal = e / a;
            if (hachureSide) {
                polygon = [[x(0), y(0)], [x(xVal), y(0)], [x(xVal), y(maxVal)], [x(0), y(maxVal)]];
            } else {
                polygon = [[x(xVal), y(0)], [x(maxVal), y(0)], [x(maxVal), y(maxVal)], [x(xVal), y(maxVal)]];
            }
        }

        svg.append("polygon")
            .attr("points", polygon.map(d => d.join(",")).join(" "))
            .attr("fill", color)
            .attr("opacity", 0.1);

        const legendItem = document.createElement("div");
        legendItem.innerHTML = `<span style="display:inline-block;width:14px;height:14px;background:${color};margin-right:6px;"></span> ${a}x₁ + ${b}x₂ ${sign} ${e}`;
        legende.appendChild(legendItem);

        contraintes[index].color = color;
    });

    const c1 = parseFloat(document.getElementById("c1").value);
    const c2 = parseFloat(document.getElementById("c2").value);
    const colorObj = getRandomColor();

    function pointValide(x1, x2) {
        return contraintes.every(({ a, b, e, sign }) => {
            if (sign === "<=") return a * x1 + b * x2 <= e + 1e-9;
            else return a * x1 + b * x2 >= e - 1e-9;
        });
    }

    let candidats = [];

    for (let i = 0; i < contraintes.length; i++) {
        for (let j = i + 1; j < contraintes.length; j++) {
            const { a: a1, b: b1, e: e1 } = contraintes[i];
            const { a: a2, b: b2, e: e2 } = contraintes[j];

            const det = a1 * b2 - a2 * b1;
            if (Math.abs(det) < 1e-12) continue;

            const x1 = (e1 * b2 - e2 * b1) / det;
            const x2 = (a1 * e2 - a2 * e1) / det;

            if (x1 >= -1e-9 && x2 >= -1e-9 && pointValide(x1, x2)) {
                candidats.push({ x1, x2 });
            }
        }
    }

    contraintes.forEach(({ a, b, e }) => {
        if (b !== 0) {
            const x1 = 0;
            const x2 = e / b;
            if (x2 >= -1e-9 && pointValide(x1, x2)) candidats.push({ x1, x2 });
        }
        if (a !== 0) {
            const x1 = e / a;
            const x2 = 0;
            if (x1 >= -1e-9 && pointValide(x1, x2)) candidats.push({ x1, x2 });
        }
    });

    if (pointValide(0, 0)) candidats.push({ x1: 0, x2: 0 });

    // MINIMISATION
    let best = null;
    let bestVal = Infinity;
    candidats.forEach(({ x1, x2 }) => {
        const val = c1 * x1 + c2 * x2;
        if (val < bestVal) {
            bestVal = val;
            best = { x1, x2 };
        }
    });

    const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

   if (best) {
    let ptsObj = [];
    if (c2 !== 0) {
        // Droite parallèle à la fonction objectif, passant par (x1, x2)
        const slope = -c1 / c2;
        const intercept = best.x2 - slope * best.x1;

        let y1 = slope * 0 + intercept;
        let y2 = slope * maxVal + intercept;

        y1 = clamp(y1, 0, maxVal);
        y2 = clamp(y2, 0, maxVal);

        ptsObj.push([0, y1], [maxVal, y2]);
    } else if (c1 !== 0) {
        // c2 == 0 → droite verticale
        const xVal = clamp(best.x1, 0, maxVal);
        ptsObj.push([xVal, 0], [xVal, maxVal]);
    }

    svg.append("line")
        .attr("x1", x(ptsObj[0][0]))
        .attr("y1", y(ptsObj[0][1]))
        .attr("x2", x(ptsObj[1][0]))
        .attr("y2", y(ptsObj[1][1]))
        .attr("stroke", colorObj)
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "6,3");

    svg.append("circle")
        .attr("cx", x(best.x1))
        .attr("cy", y(best.x2))
        .attr("r", 5)
        .attr("fill", colorObj);

    svg.append("text")
        .attr("x", x(best.x1) + 5)
        .attr("y", y(best.x2) - 10)
        .attr("fill", colorObj)
        .style("font-size", "12px")
        .text(` (${best.x1.toFixed(2)}, ${best.x2.toFixed(2)})`);

    const legendItem = document.createElement("div");
    legendItem.innerHTML = `<span style="display:inline-block;width:14px;height:14px;background:${colorObj};margin-right:6px;"></span> Min Z = ${c1}x₁ + ${c2}x₂ = ${bestVal.toFixed(2)}`;
    legende.appendChild(legendItem);

    const solDiv = document.createElement("div");
    solDiv.style.marginTop = "10px";
    solDiv.style.fontWeight = "bold";
    solDiv.innerHTML = `
      Solution optimale :<br>
      x₁ = ${best.x1.toFixed(2)}<br>
      x₂ = ${best.x2.toFixed(2)}<br>
      Z = ${bestVal.toFixed(2)}
    `;
    legende.appendChild(solDiv);
} else {
    legende.innerHTML += "<div style='margin-top:10px; font-weight:bold; color:red;'>Aucune solution réalisable trouvée.</div>";
}

}
