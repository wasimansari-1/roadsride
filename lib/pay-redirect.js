// Sends the browser to PayU by submitting a hidden form (PayU needs a real POST).
export function goToPayU(pay) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = pay.action;
  for (const [k, v] of Object.entries(pay.fields)) {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = k;
    i.value = v;
    form.appendChild(i);
  }
  document.body.appendChild(form);
  form.submit();
}
