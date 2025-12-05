// parâmetros do tanque (m) 
const ALTURA_TANQUE_M = 0.22;     // altura total do tanque (m)
let DIAMETRO_BASE_M = 0.2;      // diâmetro da base (m) - você pode atualizar dinamicamente

// Capacidade máxima em litros (calculada)
function capacidadeMaximaLitros(altura_m = ALTURA_TANQUE_M, diametro_m = DIAMETRO_BASE_M) {
    const r = diametro_m / 2.0;
    const vol_m3 = Math.PI * r * r * altura_m;
    return vol_m3 * 1000.0; // em litros
}

// Volume atual em litros a partir do nível (m)
function litrosATual(nivel_m, diametro_m = DIAMETRO_BASE_M) {
    const r = diametro_m / 2.0;
    const vol_m3 = Math.PI * r * r * nivel_m;
    return vol_m3 * 1000.0;
}

let lastKnownPercent = 0; // Armazena último percentual recebido.
let lastKnownNivelM = 0;  // Armazena último nível em metros.

// Elementos HTML 
const water = document.getElementById("water-level");
const percentLabel = document.getElementById("percent");
const percentFooterLabel = document.getElementById("percent-footer");
const timestampLabel = document.getElementById("timestamp");
const litrosLabel = document.getElementById("litros-label");
const metrosLabel = document.getElementById("metros-label");
const statusConnIcon = document.querySelector('#status-conn i');
const statusUpdateLabel = document.getElementById('timestamp-footer');


// WEBSOCKET 

// Evita múltiplas conexões WebSocket 
if (sessionStorage.getItem("ws_connected") !== "true") {
    sessionStorage.setItem("ws_connected", "true");
}

let socket;
const WS_URL = "ws://localhost:8080";

function connectWebSocket() {

    if (sessionStorage.getItem("ws_connected") !== "true") return;

    if (!socket || socket.readyState === WebSocket.CLOSED) {
        socket = new WebSocket(WS_URL);

        socket.onopen = () => {
            console.log("✅ Conectado ao WebSocket do Node.js!");
            percentFooterLabel.style.color = "var(--text-color)";
        };

        socket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.percent !== undefined && data.nivel_m !== undefined) {
                    updateWaterLevel(data.percent, data.nivel_m, true); 
                }
            } catch (e) {
                console.error("❌ ERRO de JSON/Parsing. Mensagem ignorada.", e);
            }
        };

        socket.onclose = () => {
            console.warn("⚠️ WebSocket desconectado. Tentando reconectar em 5s...");
            setTimeout(connectWebSocket, 5000);
        };

        socket.onerror = (error) => {
            console.error("❌ ERRO no WebSocket:", error);
        };
    }
}

// Inicia conexão
connectWebSocket();
console.log("Conexão WebSocket inicializada");


// Inicializa a tela com 0% e status de desconectado
document.addEventListener('DOMContentLoaded', () => {
    updateWaterLevel(0, 0, false);
});

// Atualiza a tela
function updateWaterLevel(percent, nivelM, isConnected) {

    // armazena só se válido e conectado
    if (isConnected && percent !== undefined && nivelM !== undefined) {
        lastKnownPercent = percent;
        lastKnownNivelM = nivelM;
        console.log(`Dados válidos salvos: ${percent}% / ${nivelM}m`);
    }

    // Recalcula litros usando o último nível conhecido
    const capacidadeMaxL = capacidadeMaximaLitros(ALTURA_TANQUE_M, DIAMETRO_BASE_M);
    const litros = litrosATual(lastKnownNivelM, DIAMETRO_BASE_M);

    // Atualiza visual 
    water.style.height = lastKnownPercent + "%";
    percentLabel.textContent = Math.round(lastKnownPercent) + "%";
    percentFooterLabel.textContent = lastKnownPercent.toFixed(1) + "%";

    // Atualiza Litros e Metros
    litrosLabel.textContent = Math.round(litros) + " L";
    metrosLabel.textContent = lastKnownNivelM.toFixed(3) + " m";

    // mostra capacidade máxima em console 
    console.log(`Capacidade máxima: ${capacidadeMaxL.toFixed(0)} L, Atual: ${litros.toFixed(0)} L`);

    if (lastKnownPercent <= 20) percentFooterLabel.classList.add('red');
    else percentFooterLabel.classList.remove('red');

    if (isConnected) {
        const timeStr = new Date().toLocaleTimeString("pt-BR");
        timestampLabel.textContent = "Conectado. Última leitura: " + timeStr;
        statusUpdateLabel.textContent = new Date().toLocaleString("pt-BR");
        statusConnIcon.classList.remove('fa-circle-down');
        statusConnIcon.classList.add('fa-circle-up');
        statusConnIcon.style.color = 'var(--success-color)';
    } else {
        timestampLabel.textContent = "Desconectado. Exibindo último valor.";
        statusUpdateLabel.textContent = "N/A";
        statusConnIcon.classList.remove('fa-circle-up');
        statusConnIcon.classList.add('fa-circle-down');
        statusConnIcon.style.color = 'var(--danger-color)';
    }
}