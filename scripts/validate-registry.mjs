import fs from 'node:fs';

const raw = fs.readFileSync('tax-registry.json', 'utf8');
const data = JSON.parse(raw);

if (typeof data.schemaVersion !== 'number' || !data.updatedAt) {
  throw new Error('Отсутствуют обязательные поля schemaVersion или updatedAt');
}

if (Number.isNaN(Date.parse(data.updatedAt))) {
  throw new Error(`Некорректная дата updatedAt: ${data.updatedAt}`);
}

const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;
const container = data.parameters ?? data;

for (const [key, series] of Object.entries(container)) {
  if (!Array.isArray(series)) continue;
  // Проверяем только временные ряды с полем validFrom
  if (series.length === 0 || typeof series[0] !== 'object' || !('validFrom' in series[0])) {
    continue;
  }

  const sorted = [...series].sort((a, b) => a.validFrom.localeCompare(b.validFrom));

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i];
    if (!isoDateRe.test(item.validFrom)) {
      throw new Error(`[${key}] Некорректный формат validFrom: ${item.validFrom}`);
    }
    if (item.validTo !== null && item.validTo !== undefined) {
      if (!isoDateRe.test(item.validTo)) {
        throw new Error(`[${key}] Некорректный формат validTo: ${item.validTo}`);
      }
      if (item.validFrom > item.validTo) {
        throw new Error(`[${key}] validFrom (${item.validFrom}) позже validTo (${item.validTo})`);
      }
    }
    if (i > 0) {
      const prev = sorted[i - 1];
      if (!prev.validTo || prev.validTo >= item.validFrom) {
        throw new Error(
          `[${key}] Пересечение периодов: ${prev.validFrom}..${prev.validTo} и ${item.validFrom}..${item.validTo}`
        );
      }
    }
  }
}

console.log(`OK: tax-registry.json валиден (schema v${data.schemaVersion}, updatedAt: ${data.updatedAt})`);
