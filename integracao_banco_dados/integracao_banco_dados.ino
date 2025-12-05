#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>

const char* ssid     = "APTO";
const char* password = "220801arthur";

const char* mqtt_server = "43ecf4e6cd8e4b3b87a8d77bdc813b35.s1.eu.hivemq.cloud"; 
const int   mqtt_port   = 8883;                
const char* mqtt_user   = "Richard";
const char* mqtt_pass   = "Flamengo03";
const char* mqtt_topic  = "elevatoria/1/nivel";

WiFiClientSecure wifiClient;
PubSubClient client(wifiClient);

#define TRIG_PIN 5  // D1
#define ECHO_PIN 4 // D2

float alturaTanque = 0.20;  // altura real do tanque (m)
float alturaSensor = 0.55;  // altura real do sensor em relação ao chão (m)
unsigned long ultima = 0;

float medirDistancia() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(3);

  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duracao = pulseIn(ECHO_PIN, HIGH, 30000); 
  float d_cm = duracao * 0.0343 / 2;
  return d_cm / 100.0; // metros
}

void conectarWiFi() {
  Serial.print("Conectando ao WiFi...");
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(500);
  }

  Serial.println("\nConectado!");
  Serial.println(WiFi.localIP());
}

void reconnectMQTT() {
  while (!client.connected()) {
    Serial.print("Conectando ao MQTT... ");

    if (client.connect("ESP8266-SENSOR", mqtt_user, mqtt_pass)) {
      Serial.println("Conectado!");
    } else {
      Serial.print("Falhou, código = ");
      Serial.println(client.state());
      delay(5000);
    }
  }
}

void setup() {
  Serial.begin(115200);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  conectarWiFi();

  wifiClient.setInsecure();    

  client.setServer(mqtt_server, mqtt_port);
}

void loop() {
  if (!client.connected()) reconnectMQTT();
  client.loop();

  if (millis() - ultima >= 5000) {
    ultima = millis();

    float d = medirDistancia();
    float nivel = fmaxf(0.0f, fminf(alturaSensor - d, alturaSensor));
    float porcentagem = (nivel / alturaTanque) * 100.0;

    String endereco = WiFi.localIP().toString();

    String json = "{";
    json += "\"nivel_m\":" + String(nivel, 3) + ",";
    json += "\"percent\":" + String(porcentagem, 1) + ",";
    json += "\"endereco\":\"" + endereco + "\"";
    json += "}";

    client.publish(mqtt_topic, json.c_str());

    Serial.print("Enviado: ");
    Serial.println(json);
  }
}
