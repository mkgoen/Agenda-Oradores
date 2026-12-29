const BOSQUEJO_COLORS = {
  never: "#2E6FBA",
  // azul: nunca usado
  old: "#2F8F4E",
  // verde: más de 2 años
  mid: "#D4B106",
  // amarillo: entre 1 y 2 años
  recent: "#B0453B",
  // rojo apagado: menos de 1 año
  future: "#E03131",
  // rojo intenso: ya programado a futuro
  unavailable: "#5C3A21"
  // marrón oscuro: marcado manualmente como no disponible
};

const BOSQUEJO_LABELS = {
  never: "Nunca usado",
  old: "Hace más de 2 años",
  mid: "Entre 1 y 2 años",
  recent: "Menos de 1 año",
  future: "Futuro",
  unavailable: "Bosquejo no disponible"
};

function getBosquejoDateStatus(dateStr, t, todayIso) {
  if (!dateStr) return "never";
  if (dateStr > todayIso) return "future";
  const diffDays = Math.round((t - new Date(dateStr + "T00:00:00")) / 864e5);
  return diffDays >= 730 ? "old" : diffDays >= 365 ? "mid" : "recent";
}

function analyzeBosquejoForType(num, events, type, unavailableSet, includeNever) {
  const cleanNum = normalizeBosquejoNum(num);
  if (!cleanNum) return null;

  const matches = (events || []).filter((ev) => {
    if (ev.type !== type || !ev.speechNumber) return false;
    return normalizeBosquejoNum(ev.speechNumber) === cleanNum;
  });

  const isUnavailable = Boolean(unavailableSet && (unavailableSet.has(cleanNum) || unavailableSet.has(String(num).trim())));

  if (matches.length === 0) {
    if (!includeNever) return null;
    return {
      key: `${type}-${cleanNum}`,
      num: cleanNum,
      status: isUnavailable ? "unavailable" : "never",
      isUnavailable,
      entries: [],
      sortKey: "0000-00-00"
    };
  }

  const t = todayMidnight();
  const todayIso = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;

  const entries = matches.map((ev, idx) => ({
    key: `${type}-${cleanNum}-${ev.id || `${ev.date || "nodate"}-${idx}`}`,
    status: getBosquejoDateStatus(ev.date, t, todayIso),
    date: ev.date || null,
    speaker: ev.speakerName || ev.title || null,
    place: ev.place || null
  })).sort((a, b) => (b.date || "0000-00-00").localeCompare(a.date || "0000-00-00"));

  const newest = entries[0];
  return {
    key: `${type}-${cleanNum}`,
    num: cleanNum,
    status: isUnavailable ? "unavailable" : newest.status,
    isUnavailable,
    entries,
    sortKey: newest.date || "0000-00-00"
  };
}

function relativeAge(dateStr) {
  if (!dateStr) return "";
  const t = todayMidnight();
  const d = new Date(dateStr + "T00:00:00");
  const diffDays = Math.round((t - d) / 864e5);
  const future = diffDays < 0;
  const abs = Math.abs(diffDays);
  const years = Math.floor(abs / 365);
  const months = Math.floor((abs % 365) / 30);
  let text;
  if (years > 0) text = `${years} año${years > 1 ? "s" : ""}${months > 0 ? ` y ${months} mes${months > 1 ? "es" : ""}` : ""}`;
  else if (months > 0) text = `${months} mes${months > 1 ? "es" : ""}`;
  else text = `${abs} día${abs !== 1 ? "s" : ""}`;
  return future ? `dentro de ${text}` : `hace ${text}`;
}

function BosquejosView({ events, raw, setRaw, unavailable, setUnavailable, bosquejoTitles, setBosquejoTitles, dbExpanded, setDbExpanded, unusedExpanded, setUnusedExpanded }) {
  const [newUnavailable, setNewUnavailable] = useState("");
  const [dbSearch, setDbSearch] = useState("");
  const [localUnusedExpanded, setLocalUnusedExpanded] = useState(false);
  const isUnusedExpanded = typeof unusedExpanded === "boolean" ? unusedExpanded : localUnusedExpanded;
  const toggleUnusedExpanded = () => {
    if (typeof setUnusedExpanded === "function") setUnusedExpanded((e) => !e);
    else setLocalUnusedExpanded((e) => !e);
  };
  const dbNums = useMemo(() => Array.from({ length: 194 }, (_, i) => String(i + 1)), []);
  const dbFiltered = dbSearch.trim() ? dbNums.filter((n) => n === dbSearch.trim() || (bosquejoTitles[n] || "").toLowerCase().includes(dbSearch.trim().toLowerCase())) : dbNums;
  
  const unavailableSet = useMemo(() => {
    const set = new Set();
    (unavailable || []).forEach((n) => {
      const clean = String(n).trim();
      set.add(clean);
      const norm = normalizeBosquejoNum(clean);
      if (norm) set.add(norm);
    });
    return set;
  }, [unavailable]);

  const addUnavailable = () => {
    const n = newUnavailable.trim();
    if (!n) return;
    const clean = String(n).trim();
    const normalized = normalizeBosquejoNum(clean) || clean;
    if (!unavailable.some((x) => {
      const xClean = String(x).trim();
      const xNorm = normalizeBosquejoNum(xClean) || xClean;
      return xClean === clean || xNorm === normalized;
    })) {
      setUnavailable([...unavailable, normalized]);
    }
    setNewUnavailable("");
  };

  const removeUnavailable = (n) => {
    const clean = String(n).trim();
    const normalized = normalizeBosquejoNum(clean) || clean;
    setUnavailable(unavailable.filter((x) => {
      const xClean = String(x).trim();
      const xNorm = normalizeBosquejoNum(xClean) || xClean;
      return xClean !== clean && xNorm !== normalized;
    }));
  };

  const searchedNums = useMemo(() => {
    const rawMatches = (raw || "").match(/\d+/g) || [];
    return [...new Set(rawMatches.map((n) => String(Number(n))))];
  }, [raw]);

  const sortBosquejoResults = (list) => list.sort((a, b) => {
    const cmp = a.sortKey.localeCompare(b.sortKey);
    if (cmp !== 0) return cmp;
    const numCmp = Number(a.num) - Number(b.num);
    return isNaN(numCmp) ? a.num.localeCompare(b.num, "es") : numCmp;
  });

  const visitaResults = useMemo(() => {
    const list = searchedNums.map((n) => analyzeBosquejoForType(n, events, "visita", unavailableSet, true)).filter(Boolean);
    return sortBosquejoResults(list);
  }, [searchedNums, events, unavailableSet]);

  const salidaResults = useMemo(() => {
    const list = searchedNums.map((n) => analyzeBosquejoForType(n, events, "salida", unavailableSet, false)).filter(Boolean);
    return sortBosquejoResults(list);
  }, [searchedNums, events, unavailableSet]);

  const unusedBosquejos = useMemo(() => {
    const usedInVisitas = new Set();
    (events || []).forEach((ev) => {
      if (ev.type !== "visita" || !ev.speechNumber) return;
      const norm = normalizeBosquejoNum(ev.speechNumber);
      if (norm) usedInVisitas.add(norm);
    });
    return dbNums
      .filter((n) => !usedInVisitas.has(n))
      .sort((a, b) => Number(a) - Number(b));
  }, [dbNums, events]);

  const renderEntry = (entry, showBadge, withDivider, isCombined) =>
    React.createElement("div", {
      key: entry.key,
      className: (withDivider ? (isCombined ? "bq-entry-divider " : "mt-2 pt-2 border-t ") : "") + (isCombined ? "bq-entry-tile min-w-0" : "min-w-0"),
      style: !isCombined && withDivider ? { borderColor: COLORS.line } : undefined
    },
      React.createElement("div", { className: "flex items-center justify-between gap-2" },
        React.createElement("div", { className: "text-xs font-medium min-w-0 truncate", style: { color: COLORS.ink } }, entry.speaker || "—"),
        showBadge && React.createElement("span", {
          className: "text-[9px] px-1.5 py-0.5 rounded-full font-medium flex-shrink-0",
          style: { background: BOSQUEJO_COLORS[entry.status] + "22", color: BOSQUEJO_COLORS[entry.status] }
        }, BOSQUEJO_LABELS[entry.status])
      ),
      entry.date && React.createElement("div", { className: "text-[11px]", style: { color: COLORS.inkSoft } }, formatDate(entry.date), " · ", relativeAge(entry.date)),
      entry.place && React.createElement("div", { className: "text-[11px] flex items-center gap-1 mt-0.5", style: { color: COLORS.inkSoft } }, React.createElement(MapPin, { size: 10 }), " ", entry.place)
    );

  const renderResultCard = (r, emptyMsg) => {
    const count = r.entries.length;
    const hasMultiple = count > 1;
    const showEntryBadges = hasMultiple || r.isUnavailable;
    const colSpanClass = count >= 4
      ? "sm:col-span-2 lg:col-span-3 xl:col-span-4"
      : count === 3
        ? "sm:col-span-2 lg:col-span-3"
        : count === 2
          ? "sm:col-span-2"
          : "";
    const entriesGridClass = count >= 4
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-2.5"
      : count === 3
        ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 sm:gap-2.5"
        : count === 2
          ? "grid grid-cols-1 sm:grid-cols-2 sm:gap-2.5"
          : "";
    return React.createElement("div", {
      key: r.key,
      className: ("rounded-xl border p-3.5 flex flex-col " + colSpanClass).trim(),
      style: { borderColor: COLORS.line, background: COLORS.surface, borderLeft: `4px solid ${BOSQUEJO_COLORS[r.status]}` }
    },
      React.createElement("div", { className: "flex items-center justify-between gap-2 mb-1" },
        React.createElement("span", { className: "text-lg font-semibold", style: { fontFamily: "IBM Plex Mono, monospace", color: COLORS.ink } }, "nº ", r.num),
        React.createElement("span", { className: "text-[10px] px-2 py-0.5 rounded-full font-medium text-right", style: { background: BOSQUEJO_COLORS[r.status] + "22", color: BOSQUEJO_COLORS[r.status] } }, BOSQUEJO_LABELS[r.status])
      ),
      bosquejoTitles?.[r.num] && React.createElement("div", { className: "text-[11px] italic mb-1.5", style: { color: COLORS.inkSoft } }, bosquejoTitles[r.num]),
      r.isUnavailable && React.createElement("div", { className: "text-xs" + (count > 0 ? " mb-1.5" : ""), style: { color: COLORS.inkSoft } }, "Marcado manualmente como no disponible."),
      count > 0
        ? hasMultiple
          ? React.createElement("div", { className: entriesGridClass },
              r.entries.map((entry, idx) => renderEntry(entry, showEntryBadges, idx > 0, true))
            )
          : renderEntry(r.entries[0], showEntryBadges, r.isUnavailable, false)
        : (!r.isUnavailable && React.createElement("div", { className: "text-xs", style: { color: COLORS.inkSoft } }, emptyMsg))
    );
  };

  return React.createElement("div", null,
    React.createElement("style", null, `
      .bq-entry-divider { border-top: 1px solid ${COLORS.line}; margin-top: 8px; padding-top: 8px; }
      @media (min-width: 640px) {
        .bq-entry-divider { border-top: none; margin-top: 0; padding-top: 0; }
        .bq-entry-tile { background: ${COLORS.bg}; border: 1px solid ${COLORS.line}; border-radius: 8px; padding: 8px 10px; }
      }
    `), 
    React.createElement("div", { className: "grid grid-cols-1 lg:grid-cols-[minmax(0,33%)_320px] gap-3 mb-4" }, 
      React.createElement("div", { className: "rounded-xl border p-4", style: { borderColor: COLORS.line, background: COLORS.surface } }, 
        React.createElement("label", { className: "block" },
          React.createElement("span", {
            className: "block text-base font-semibold leading-snug mb-2",
            style: { fontFamily: "Fraunces, serif", color: COLORS.ink }
          },
            "Introduce números de bosquejos ",
            React.createElement("span", {
              className: "text-xs font-normal",
              style: { fontFamily: "Inter, sans-serif", color: COLORS.inkSoft }
            }, "(separados por espacios o comas)")
          ),
          React.createElement("textarea", {
            value: raw,
            onChange: (e) => setRaw(e.target.value),
            rows: 2,
            className: "ipt",
            placeholder: "Ej: 12, 45 67 103, 88"
          })
        ), 
        React.createElement("div", { className: "flex flex-wrap gap-3 mt-3 text-[11px]" }, 
          ["never", "old", "mid", "recent", "future", "unavailable"].map((k) => 
            React.createElement("span", { key: k, className: "flex items-center gap-1.5" }, 
              React.createElement("span", { className: "w-2.5 h-2.5 rounded-full flex-shrink-0", style: { background: BOSQUEJO_COLORS[k] } }), 
              React.createElement("span", { style: { color: COLORS.inkSoft } }, BOSQUEJO_LABELS[k])
            )
          )
        )
      ), 
      React.createElement("div", { className: "rounded-xl border p-4", style: { borderColor: COLORS.line, background: COLORS.surface } }, 
        React.createElement("span", {
          className: "block text-base font-semibold leading-snug mb-2",
          style: { fontFamily: "Fraunces, serif", color: COLORS.ink }
        }, "Bosquejos no disponibles"), 
        React.createElement("div", { className: "flex flex-wrap gap-1.5 mb-2" }, 
          unavailable.map((n) => 
            React.createElement("span", { key: n, className: "flex items-center gap-1 text-[11px] font-mono pl-2.5 pr-1 py-1 rounded-full", style: { background: BOSQUEJO_COLORS.unavailable + "22", color: BOSQUEJO_COLORS.unavailable } }, 
              n, 
              React.createElement("button", { onClick: () => removeUnavailable(n), className: "rounded-full p-0.5 hover:bg-black/10", title: "Eliminar" }, 
                React.createElement(X, { size: 10 })
              )
            )
          ), 
          unavailable.length === 0 && React.createElement("span", { className: "text-xs", style: { color: COLORS.inkSoft } }, "Ninguno marcado.")
        ), 
        React.createElement("div", { className: "flex gap-2" }, 
          React.createElement("input", {
            value: newUnavailable,
            onChange: (e) => setNewUnavailable(e.target.value.replace(/[^0-9]/g, "")),
            onKeyDown: (e) => {
              if (e.key === "Enter") addUnavailable();
            },
            inputMode: "numeric",
            placeholder: "Nº de bosquejo",
            className: "ipt text-xs"
          }), 
          React.createElement("button", { onClick: addUnavailable, className: "px-3 rounded-md text-xs font-medium flex-shrink-0", style: { background: BOSQUEJO_COLORS.unavailable + "22", color: BOSQUEJO_COLORS.unavailable } }, "Añadir")
        )
      )
    ), 
    searchedNums.length === 0
      ? React.createElement("div", { className: "rounded-xl border p-8 text-center text-sm", style: { borderColor: COLORS.line, color: COLORS.inkSoft } }, "Escribe uno o varios números de discurso para consultar cuándo se dieron por última vez.")
      : React.createElement("div", { className: "space-y-5" },
          React.createElement("div", null,
            React.createElement("span", { className: "text-[11px] font-semibold uppercase tracking-wide block mb-2", style: { color: COLORS.inkSoft } }, "Visitas (", visitaResults.length, ")"),
            React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 grid-flow-row-dense items-stretch" },
              visitaResults.map((r) => renderResultCard(r, "Ningún visitante lo ha dado todavía."))
            )
          ),
          React.createElement("div", null,
            React.createElement("span", { className: "text-[11px] font-semibold uppercase tracking-wide block mb-2", style: { color: COLORS.inkSoft } }, "Salidas (", salidaResults.length, ")"),
            salidaResults.length === 0
              ? React.createElement("div", { className: "rounded-xl border p-4 text-xs", style: { borderColor: COLORS.line, background: COLORS.surface, color: COLORS.inkSoft } }, "Sin salidas registradas para los bosquejos buscados.")
              : React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 grid-flow-row-dense items-stretch" },
                  salidaResults.map((r) => renderResultCard(r, "Sin salida registrada."))
                )
          )
        ),
    React.createElement("div", {
      className: "rounded-xl border cursor-pointer mt-6",
      onClick: toggleUnusedExpanded,
      style: { borderColor: COLORS.line, background: COLORS.surface }
    }, 
      React.createElement("div", { className: "p-4 flex items-center justify-between flex-wrap gap-3" }, 
        React.createElement("div", null, 
          React.createElement("div", { className: "text-sm font-medium", style: { color: COLORS.ink } }, "Lista de bosquejos nunca usados (", unusedBosquejos.length, ")"), 
          React.createElement("div", { className: "text-xs", style: { color: COLORS.inkSoft } }, "Bosquejos (1-194) que nunca se han presentado en eventos de visita.")
        ), 
        React.createElement(ChevronRight, { size: 18, style: { color: COLORS.inkSoft, flexShrink: 0, transform: isUnusedExpanded ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.3s ease" } })
      )
    ), 
    React.createElement("div", { className: "expand-wrap " + (isUnusedExpanded ? "sd-expanded" : "sd-collapsed") }, 
      React.createElement("div", { className: "rounded-xl border p-4 mt-2.5", style: { borderColor: COLORS.line, background: COLORS.surface }, onClick: (e) => e.stopPropagation() }, 
        unusedBosquejos.length === 0
          ? React.createElement("div", { className: "text-xs text-center py-6", style: { color: COLORS.inkSoft } }, "Todos los bosquejos han sido presentados en visitas al menos una vez.")
          : React.createElement("div", { className: "space-y-1.5 overflow-y-auto", style: { maxHeight: 480 } },
              unusedBosquejos.map((n) => {
                const title = (bosquejoTitles && bosquejoTitles[n]) ? bosquejoTitles[n].trim() : "";
                const isUnavailable = unavailableSet.has(n);
                return React.createElement("div", {
                  key: n,
                  className: "flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg min-w-0",
                  style: { background: COLORS.bg }
                },
                  React.createElement("span", { className: "text-xs font-mono flex-shrink-0", style: { width: 34, color: BOSQUEJO_COLORS.never, fontWeight: 600 } }, n),
                  React.createElement("div", { className: "flex items-center gap-2 min-w-0 flex-1" },
                    React.createElement("span", {
                      className: "text-xs truncate" + (title ? "" : " italic") + (isUnavailable ? " font-medium" : ""),
                      style: { color: isUnavailable ? BOSQUEJO_COLORS.unavailable : (title ? COLORS.ink : COLORS.inkSoft) }
                    }, title || "(sin título)"),
                    isUnavailable && React.createElement("span", {
                      className: "text-[10px] px-2 py-0.5 rounded-full font-medium flex-shrink-0",
                      style: { background: BOSQUEJO_COLORS.unavailable + "22", color: BOSQUEJO_COLORS.unavailable }
                    }, "No disponible")
                  )
                );
              })
            )
      )
    ),
    React.createElement("div", {
      className: "rounded-xl border cursor-pointer mt-3",
      onClick: () => setDbExpanded((e) => !e),
      style: { borderColor: COLORS.line, background: COLORS.surface }
    }, 
      React.createElement("div", { className: "p-4 flex items-center justify-between flex-wrap gap-3" }, 
        React.createElement("div", null, 
          React.createElement("div", { className: "text-sm font-medium", style: { color: COLORS.ink } }, "Base de datos de bosquejos"), 
          React.createElement("div", { className: "text-xs", style: { color: COLORS.inkSoft } }, "Asocia un título a cada número (1-194) para que se autocomplete en eventos e invitaciones.")
        ), 
        React.createElement(ChevronRight, { size: 18, style: { color: COLORS.inkSoft, flexShrink: 0, transform: dbExpanded ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.3s ease" } })
      )
    ), 
    React.createElement("div", { className: "expand-wrap " + (dbExpanded ? "sd-expanded" : "sd-collapsed") }, 
      React.createElement("div", { className: "rounded-xl border p-4 mt-2.5", style: { borderColor: COLORS.line, background: COLORS.surface }, onClick: (e) => e.stopPropagation() }, 
        React.createElement("div", { className: "flex items-center gap-2 px-2 py-1.5 rounded-lg mb-3", style: { background: COLORS.bg, border: `1px solid ${COLORS.line}` } }, 
          React.createElement(Search, { size: 14, style: { color: COLORS.inkSoft } }), 
          React.createElement("input", {
            value: dbSearch,
            onChange: (e) => setDbSearch(e.target.value),
            placeholder: "Buscar por número o título…",
            className: "bg-transparent text-sm outline-none flex-1"
          })
        ), 
        React.createElement("div", { className: "space-y-1.5 overflow-y-auto", style: { maxHeight: 900 } }, 
          dbFiltered.map((n) => 
            React.createElement("div", { key: n, className: "flex items-center gap-2" }, 
              React.createElement("span", { className: "text-xs font-mono flex-shrink-0", style: { width: 34, color: COLORS.teal, fontWeight: 600 } }, n), 
              React.createElement("input", {
                value: bosquejoTitles[n] || "",
                onChange: (e) => setBosquejoTitles((prev) => ({ ...prev, [n]: e.target.value })),
                placeholder: "Título del bosquejo…",
                className: "ipt text-xs"
              })
            )
          ), 
          dbFiltered.length === 0 && React.createElement("div", { className: "text-xs text-center py-6", style: { color: COLORS.inkSoft } }, "Sin coincidencias.")
        )
      )
    )
  );
}