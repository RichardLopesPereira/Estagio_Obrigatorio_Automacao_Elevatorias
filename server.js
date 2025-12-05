const mqtt = require('mqtt');
const sqlite3 = require('sqlite3').verbose();
const WebSocket = require('ws');
const http = require('http');


// CONFIGURAÇÃO DO WEBSOCKET

const wsPort = 8080;
const server = http.createServer();
const wss = new WebSocket.Server({ server });

const CALIBRACAO_BASE_M = 0.005; 

wss.on('connection', (ws) => {
console.log(`🌐 Novo cliente Web conectado. Total de clientes: ${wss.clients.size}`);
});

server.listen(wsPort, () => {
console.log(`📡 Servidor WebSocket ouvindo na porta ${wsPort}`);
});


// CONFIGURAÇÕES DO MQTT

const host = "43ecf4e6cd8e4b3b87a8d77bdc813b35.s1.eu.hivemq.cloud";
const port = 8883;
const username = "Richard";
const password = "Flamengo03";
const topic = "elevatoria/1/nivel";
const mqttUrl = `mqtts://${host}:${port}`;


// CONFIGURAÇÃO DO SQLITE

const db = new sqlite3.Database('elevatorias.db');


// CONEXÃO MQTT COM TLS

const options = {
    username,
    password,
    rejectUnauthorized: false
};

console.log("🔌 Conectando ao HiveMQ Cloud...");
const client = mqtt.connect(mqttUrl, options);

client.on("connect", () => {
    console.log("✅ Conectado ao HiveMQ!");
    client.subscribe(topic, () => {
        console.log("📡 Inscrito no tópico:", topic);
    });
});


// LÓGICA PRINCIPAL

client.on("connect", () => {
    console.log("🔌 Conectado ao MQTT");
    client.subscribe("elevatoria/dados");
});


// PROCESSAR MENSAGEM MQTT

client.on("message", (topic, message) => {
    try {
        const data = JSON.parse(message.toString());
        console.log("📩 Recebido:", data);

        const endereco = data.endereco;
        const nivelM = parseFloat(data.nivel_m);
        const percent = parseFloat(data.percent);

        if (!endereco || isNaN(nivelM) || isNaN(percent)) {
            console.error("❌ Dados inválidos:", data);
            return;
        }
        
        const nivel_corrigido = aplicarCalibracao(nivelM);

        // Verifica se elevatória existe
        
        db.get(
            "SELECT IdElevatoria FROM Elevatorias WHERE EnderecoEsp = ?",
            [endereco],
            (err, row) => {
                if (err) {
                    console.error("❌ Erro ao consultar Elevatorias:", err);
                    return;
                }

                if (!row) {
                    console.log("➕ Criando nova elevatória:", endereco);

                    db.run(
                        `INSERT INTO Elevatorias (Nome, EnderecoEsp)
                         VALUES (?, ?)`,
                        ["Elevatória Automática", endereco],
                        function (err) {
                            if (err) {
                                console.error("❌ Erro ao criar elevatória:", err);
                                return;
                            }

                            const novoId = this.lastID;
                            console.log("✔ Nova elevatória criada ID:", novoId);

                            salvarHistorico(novoId, percent, nivel_corrigido, endereco);
                        }
                    );
                } else {
                    console.log("✔ Elevatória encontrada ID:", row.IdElevatoria);
                    salvarHistorico(row.IdElevatoria, percent, nivel_corrigido, endereco);
                }
            }
        );
    } catch (error) {
        console.error("❌ Erro ao processar mensagem MQTT:", error);
    }
});


function aplicarCalibracao(nivelMedido) {
    return Number((nivelMedido - CALIBRACAO_BASE_M).toFixed(3));
}

function salvarHistorico(idElevatoria, percent, valorM, endereco) {
    const valorL = valorM * 1000; // litro = metro * 1000

    db.run(
        `INSERT INTO HistoricoMedidas (IdElevatoria, Porcentagem, ValorM, ValorL)
         VALUES (?, ?, ?, ?)`,
        [idElevatoria, percent, valorM, valorL],
        (err) => {
            if (err) {
                console.error("❌ Erro ao inserir no histórico:", err);
            } else {
                console.log("📌 Histórico salvo! → ID Elevatória:", idElevatoria);
                broadcastWebSocket({ percent, nivel_m: valorM, endereco });
            }
        }
    );
}

// FUNÇÃO PARA ENVIAR PARA TODOS OS WEBSOCKETS

function broadcastWebSocket(data) {
    const json = JSON.stringify(data);
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(json);
        }
    });
    console.log("📤 Enviado via WebSocket:", json);
}
