function InviteModal({ speaker, bosquejoTitles, onClose }) {
  const options = speaker.bosquejos || [];
  const [speechNumber, setSpeechNumber] = useState(options[0] || "");
  const [date, setDate] = useState("");
  const handleGenerate = () => {
    exportInvitationPdf({
      speakerName: speaker.name,
      speechNumber,
      title: bosquejoTitles?.[speechNumber] || "",
      date,
      origin: speaker.origin
    }, bosquejoTitles);
    onClose();
  };
  return /* @__PURE__ */ React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4", style: { background: "rgba(20,20,15,0.45)" } }, /* @__PURE__ */ React.createElement("div", { className: "w-full max-w-sm rounded-2xl shadow-xl flex flex-col", style: { background: COLORS.surface } }, /* @__PURE__ */ React.createElement("div", { className: "flex items-center justify-between px-5 py-4 border-b", style: { borderColor: COLORS.line } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "text-base font-semibold", style: { fontFamily: "Fraunces, serif" } }, "Invitar a ", speaker.name), /* @__PURE__ */ React.createElement("div", { className: "text-[11px]", style: { color: COLORS.inkSoft } }, speaker.origin || "\u2014")), /* @__PURE__ */ React.createElement("button", { onClick: onClose, className: "btn-close-red w-7 h-7", title: "Cerrar", "aria-label": "Cerrar" }, /* @__PURE__ */ React.createElement(X, { size: 16 }))), /* @__PURE__ */ React.createElement("div", { className: "p-5 space-y-3" }, /* @__PURE__ */ React.createElement(Field, { label: "N\xBA de bosquejo disponible" }, options.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "text-xs px-3 py-2 rounded-lg", style: { background: "#FBF0E4", color: "#8A5A1E" } }, "Este orador no tiene bosquejos registrados todav\xEDa.") : /* @__PURE__ */ React.createElement("select", { value: speechNumber, onChange: (e) => setSpeechNumber(e.target.value), className: "ipt" }, options.map((n) => /* @__PURE__ */ React.createElement("option", { key: n, value: n }, n, " - ", bosquejoTitles?.[n] || "(sin t\xEDtulo)")))), /* @__PURE__ */ React.createElement(Field, { label: "Fecha" }, /* @__PURE__ */ React.createElement("input", { type: "date", value: date, onChange: (e) => setDate(e.target.value), className: "ipt" }))), /* @__PURE__ */ React.createElement("div", { className: "px-5 py-4 border-t", style: { borderColor: COLORS.line } }, /* @__PURE__ */ React.createElement("button", { onClick: handleGenerate, className: "w-full py-2.5 rounded-lg text-sm font-medium text-white", style: { background: COLORS.teal } }, "Generar invitaci\xF3n"))));
}
