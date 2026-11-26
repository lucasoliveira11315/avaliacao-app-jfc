const { onCall } = require("firebase-functions/v2/https");

exports.verificarEmuladores = onCall(
  { region: "us-central1" },
  () => ({
    ok: true,
    mensagem: "Functions local funcionando!"
  })
);
