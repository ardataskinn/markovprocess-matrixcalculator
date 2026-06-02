const stateCountInput = document.getElementById("stateCount");
const buildMatrixBtn = document.getElementById("buildMatrixBtn");
const matrixContainer = document.getElementById("matrixContainer");
const stateLabels = document.getElementById("stateLabels");
const initialVectorContainer = document.getElementById("initialVectorContainer");
const stepCountInput = document.getElementById("stepCount");
const calculateBtn = document.getElementById("calculateBtn");
const validationResult = document.getElementById("validationResult");
const analysisResult = document.getElementById("analysisResult");

function createStateNames(n) {
  return Array.from({ length: n }, (_, i) => `S${i + 1}`);
}

function buildInputs() {
  const n = Number(stateCountInput.value);
  if (!Number.isInteger(n) || n < 2 || n > 8) {
    stateCountInput.value = "3";
    return buildInputs();
  }

  const names = createStateNames(n);
  stateLabels.innerHTML = names.map((name) => `<span>${name}</span>`).join("");

  let table = `<table class="matrix-table"><thead><tr><th></th>${names.map((name) => `<th>${name}</th>`).join("")}</tr></thead><tbody>`;
  for (let i = 0; i < n; i += 1) {
    table += `<tr><th>${names[i]}</th>`;
    for (let j = 0; j < n; j += 1) {
      const defaultValue = i === j ? "0.5" : (0.5 / (n - 1)).toFixed(3);
      table += `<td><input type="number" step="0.001" min="0" max="1" data-row="${i}" data-col="${j}" value="${defaultValue}"></td>`;
    }
    table += "</tr>";
  }
  table += "</tbody></table>";
  matrixContainer.innerHTML = table;

  const vectorHtml = names
    .map((name, idx) => {
      const val = (1 / n).toFixed(3);
      return `<div class="vector-item"><label>${name}</label><input type="number" step="0.001" min="0" max="1" data-vindex="${idx}" value="${val}"></div>`;
    })
    .join("");
  initialVectorContainer.innerHTML = `<p>Başlangıç olasılık dağılımı v0:</p><div class="vector-grid">${vectorHtml}</div>`;
  validationResult.textContent = "";
  analysisResult.textContent = "";
}

function readMatrix(n) {
  const matrix = Array.from({ length: n }, () => Array(n).fill(0));
  const inputs = matrixContainer.querySelectorAll("input[data-row]");
  inputs.forEach((input) => {
    const i = Number(input.dataset.row);
    const j = Number(input.dataset.col);
    matrix[i][j] = Number(input.value);
  });
  return matrix;
}

function readVector(n) {
  const vector = Array(n).fill(0);
  const inputs = initialVectorContainer.querySelectorAll("input[data-vindex]");
  inputs.forEach((input) => {
    const idx = Number(input.dataset.vindex);
    vector[idx] = Number(input.value);
  });
  return vector;
}

function isValidProbability(x) {
  return Number.isFinite(x) && x >= 0 && x <= 1;
}

function validateMatrix(matrix) {
  const epsilon = 1e-6;
  for (let i = 0; i < matrix.length; i += 1) {
    const row = matrix[i];
    if (row.some((x) => !isValidProbability(x))) {
      return { ok: false, message: `${i + 1}. satırda [0, 1] aralığı dışında değer var.` };
    }
    const sum = row.reduce((acc, x) => acc + x, 0);
    if (Math.abs(sum - 1) > 1e-3) {
      return { ok: false, message: `${i + 1}. satır toplamı 1 değil. Toplam = ${sum.toFixed(4)}` };
    }
    if (Math.abs(sum - 1) <= epsilon) {
      continue;
    }
  }
  return { ok: true, message: "Geçiş matrisi geçerli: tüm satırlar olasılık dağılımı." };
}

function validateVector(vector) {
  const sum = vector.reduce((acc, x) => acc + x, 0);
  if (vector.some((x) => !isValidProbability(x))) {
    return { ok: false, message: "Başlangıç dağılımında [0, 1] dışında değer var." };
  }
  if (Math.abs(sum - 1) > 1e-3) {
    return { ok: false, message: `Başlangıç dağılımı toplamı 1 değil. Toplam = ${sum.toFixed(4)}` };
  }
  return { ok: true, message: "Başlangıç dağılımı geçerli." };
}

function multiplyMatrices(a, b) {
  const n = a.length;
  const out = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i += 1) {
    for (let k = 0; k < n; k += 1) {
      for (let j = 0; j < n; j += 1) {
        out[i][j] += a[i][k] * b[k][j];
      }
    }
  }
  return out;
}

function multiplyVectorMatrix(v, m) {
  const n = v.length;
  const out = Array(n).fill(0);
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      out[j] += v[i] * m[i][j];
    }
  }
  return out;
}

function matrixPower(matrix, n) {
  const size = matrix.length;
  let result = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (i === j ? 1 : 0))
  );
  let base = matrix.map((row) => [...row]);
  let power = n;
  while (power > 0) {
    if (power % 2 === 1) {
      result = multiplyMatrices(result, base);
    }
    base = multiplyMatrices(base, base);
    power = Math.floor(power / 2);
  }
  return result;
}

function isRegular(matrix) {
  const n = matrix.length;
  let current = matrix.map((row) => [...row]);
  const maxSteps = n * n + 1;
  for (let step = 1; step <= maxSteps; step += 1) {
    const allPositive = current.every((row) => row.every((x) => x > 0));
    if (allPositive) {
      return { regular: true, step };
    }
    current = multiplyMatrices(current, matrix);
  }
  return { regular: false, step: null };
}

function formatVector(v) {
  return `[${v.map((x) => x.toFixed(4)).join(", ")}]`;
}

function formatMatrix(m) {
  return `<div>${m
    .map((row) => `[${row.map((x) => x.toFixed(4)).join(", ")}]`)
    .join("<br>")}</div>`;
}

function calcAnalysis() {
  const n = Number(stateCountInput.value);
  const steps = Number(stepCountInput.value);
  if (!Number.isInteger(steps) || steps < 1) {
    analysisResult.innerHTML = `<span class="bad">Adım sayısı en az 1 olmalı.</span>`;
    return;
  }

  const matrix = readMatrix(n);
  const vector = readVector(n);

  const matrixCheck = validateMatrix(matrix);
  const vectorCheck = validateVector(vector);

  const isValid = matrixCheck.ok && vectorCheck.ok;
  const allMsg = `${matrixCheck.message}<br>${vectorCheck.message}`;
  validationResult.innerHTML = isValid
    ? `<span class="good">${allMsg}</span>`
    : `<span class="bad">${allMsg}</span>`;

  if (!isValid) {
    analysisResult.innerHTML = `<span class="bad">Hesaplama için önce geçerli bir matris ve başlangıç vektörü gir.</span>`;
    return;
  }

  const pN = matrixPower(matrix, steps);
  const vN = multiplyVectorMatrix(vector, pN);
  const regular = isRegular(matrix);
  const oneStep = multiplyVectorMatrix(vector, matrix);
  const entropy = -vN.reduce((acc, p) => (p > 0 ? acc + p * Math.log2(p) : acc), 0);

  analysisResult.innerHTML = `
    <div><strong>${steps} adım sonrası geçiş matrisi P^${steps}:</strong></div>
    ${formatMatrix(pN)}
    <div style="margin-top:8px;"><strong>v${steps} = v0 * P^${steps}:</strong> ${formatVector(vN)}</div>
    <div><strong>1 adım sonrası dağılım:</strong> ${formatVector(oneStep)}</div>
    <div><strong>Regular kontrolü:</strong> ${
      regular.regular
        ? `<span class="good">Evet. P^${regular.step} matrisinde tüm elemanlar pozitiftir.</span>`
        : `<span class="bad">Hayır. Test edilen adımlarda tüm elemanlar pozitif olmadı.</span>`
    }</div>
    <div><strong>v${steps} entropisi:</strong> ${entropy.toFixed(4)} bit</div>
  `;
}

buildMatrixBtn.addEventListener("click", buildInputs);
calculateBtn.addEventListener("click", calcAnalysis);
buildInputs();
