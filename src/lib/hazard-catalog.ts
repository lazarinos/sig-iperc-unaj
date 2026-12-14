/**
 * Catálogo Maestro de Peligros UNAJ
 * Adaptado del catálogo de SySO Automation y enriquecido con peligros
 * universitarios reales de la UNAJ (Juliaca, Puno).
 */

export interface HazardCatalogItem {
  code: string;
  name: string;
  category:
    | "SEGURIDAD"
    | "FISICO"
    | "QUIMICO"
    | "BIOLOGICO"
    | "ERGONOMICO"
    | "PSICOSOCIAL"
    | "EMERGENCIA";
  defaultRiskEvent: string;
  defaultConsequence: string;
  suggestedControls: string[];
}

export const UNAJ_HAZARD_CATALOG: HazardCatalogItem[] = [
  // A. SEGURIDAD / MECÁNICOS / ELÉCTRICOS / VEHICULARES
  {
    code: "S-01",
    name: "Pisos resbaladizos, desnivelados o con obstáculos",
    category: "SEGURIDAD",
    defaultRiskEvent: "Caída de personas al mismo nivel",
    defaultConsequence: "Contusiones, esguinces, fracturas leves",
    suggestedControls: ["Piso antideslizante", "Orden y limpieza 5S", "Señalización de piso húmedo"],
  },
  {
    code: "S-02",
    name: "Trabajo en altura (> 1.80 m) en techos o módulos solares",
    category: "SEGURIDAD",
    defaultRiskEvent: "Caída de personas a distinto nivel",
    defaultConsequence: "Politraumatismo, fracturas graves, fatalidad",
    suggestedControls: ["Líneas de vida y barandas", "PETAR de Trabajo en Altura", "Arnés de cuerpo completo con absorbedor"],
  },
  {
    code: "S-03",
    name: "Tableros eléctricos, cables energizados o equipos sin puesta a tierra",
    category: "SEGURIDAD",
    defaultRiskEvent: "Contacto eléctrico directo o indirecto (electrocución)",
    defaultConsequence: "Quemaduras eléctricas, fibrilación ventricular, muerte",
    suggestedControls: ["Pozo a tierra certificado e interruptores diferenciales", "Bloqueo y etiquetado (LOTO)", "Guantes dieléctricos y calzado aislante"],
  },
  {
    code: "S-04",
    name: "Partes móviles de maquinaria (telares, tornos, prensas, brazos robóticos)",
    category: "SEGURIDAD",
    defaultRiskEvent: "Atrapamiento mecánico o aplastamiento",
    defaultConsequence: "Amputaciones, fracturas expuestas, laceraciones severas",
    suggestedControls: ["Guardas fijas y paradas de emergencia", "PETS de operación de maquinaria", "Prohibición de ropa suelta / cabello recogido"],
  },
  {
    code: "S-05",
    name: "Superficies calientes, marmitas, autoclaves o vapor a presión",
    category: "SEGURIDAD",
    defaultRiskEvent: "Contacto térmico con superficies o fluidos calientes",
    defaultConsequence: "Quemaduras de segundo y tercer grado",
    suggestedControls: ["Aislamiento térmico y válvulas de alivio calibradas", "Señalización de superficie caliente", "Guantes térmicos y mandil impermeable"],
  },
  {
    code: "S-06",
    name: "Herramientas manuales, cortantes o punzocortantes (bisturíes, cuchillas)",
    category: "SEGURIDAD",
    defaultRiskEvent: "Cortes, golpes o punciones",
    defaultConsequence: "Heridas cortantes, infecciones, pérdida de tejido",
    suggestedControls: ["Contenedores rígidos para punzocortantes", "Inspección pre-uso de herramientas", "Guantes anticorte"],
  },
  {
    code: "S-07",
    name: "Proyección de partículas, virutas o esquirlas (soldadura / mecanizado)",
    category: "SEGURIDAD",
    defaultRiskEvent: "Impacto de partículas en ojos o rostro",
    defaultConsequence: "Lesiones oculares graves, quemaduras faciales",
    suggestedControls: ["Pantallas protectoras en esmeriles/tornos", "PETS de soldadura y corte", "Careta facial / lentes de policarbonato"],
  },
  {
    code: "S-08",
    name: "Balones de GLP, líneas de gas o materiales inflamables (Comedor / Labs)",
    category: "SEGURIDAD",
    defaultRiskEvent: "Fuga de gas, incendio o explosión",
    defaultConsequence: "Quemaduras graves, asfixia, colapso estructural",
    suggestedControls: ["Detectores de gas y válvula de corte rápido", "Extintores PQS/CO2/Clase K vigentes", "Mantenimiento preventivo de red de gas"],
  },
  {
    code: "S-09",
    name: "Tránsito vehicular en carretera y operación de buses universitarios intersedes",
    category: "SEGURIDAD",
    defaultRiskEvent: "Colisión vehicular, despiste o atropello en ruta La Capilla – Ayabacas",
    defaultConsequence: "Politraumatismo, fracturas graves, fatalidad",
    suggestedControls: ["Limitador de velocidad GPS y mantenimiento preventivo", "Check-list pre-operacional diario y manejo defensivo", "Cinturón de seguridad obligatorio"],
  },
  {
    code: "S-10",
    name: "Espacios confinados (cisternas, pozos sépticos, cámaras de bombeo)",
    category: "SEGURIDAD",
    defaultRiskEvent: "Atmósfera deficiente de oxígeno o acumulación de gases tóxicos",
    defaultConsequence: "Asfixia, intoxicación aguda, muerte",
    suggestedControls: ["Monitor multigás calibrado y ventilación forzada", "PETAR de Espacio Confinado y vigía permanente", "Arnés de rescate con trípode"],
  },
  {
    code: "S-11",
    name: "Escaleras, gradas, pendientes o desniveles en pabellones y accesos",
    category: "SEGURIDAD",
    defaultRiskEvent: "Caída al mismo nivel o caída a distinto nivel en gradas/pendientes",
    defaultConsequence: "Contusiones, esguinces, fracturas",
    suggestedControls: ["Pasamanos continuos, barandas y cintas antideslizantes", "Señalización preventiva en áreas inclinadas", "Calzado antideslizante certificado ISO 20345"],
  },

  // B. FÍSICOS
  {
    code: "F-01",
    name: "Ruido continuo o intermitente en talleres textiles / industriales (> 85 dBA)",
    category: "FISICO",
    defaultRiskEvent: "Exposición prolongada a niveles elevados de ruido",
    defaultConsequence: "Hipoacusia neurosensorial inducida por ruido, fatiga",
    suggestedControls: ["Encapsulamiento acústico y mantenimiento", "Monitoreo ocupacional de ruido", "Protectores auditivos tipo copa o tapón"],
  },
  {
    code: "F-02",
    name: "Iluminación deficiente o deslumbramiento en laboratorios y aulas",
    category: "FISICO",
    defaultRiskEvent: "Exposición a iluminación inadecuada",
    defaultConsequence: "Fatiga visual, cefaleas, incremento de errores operativos",
    suggestedControls: ["Luminarias LED con luxometría normativa", "Mantenimiento periódico de luminarias"],
  },
  {
    code: "F-03",
    name: "Radiación solar UV extrema (Altiplano — Juliaca 3,824 m s. n. m.)",
    category: "FISICO",
    defaultRiskEvent: "Exposición a radiación UV en prácticas de campo / módulos exteriores",
    defaultConsequence: "Quemaduras solares, queratitis, cáncer de piel a largo plazo",
    suggestedControls: ["Techos/sombreadores en módulos exteriores", "Horarios de menor índice UV", "Bloqueador FPS 50+, sombrero ala ancha, lentes UV"],
  },
  {
    code: "F-04",
    name: "Temperaturas bajas extremas / heladas en el Altiplano",
    category: "FISICO",
    defaultRiskEvent: "Exposición prolongada a frío intenso",
    defaultConsequence: "Enfermedades respiratorias, hipotermia leve, pérdida de destreza",
    suggestedControls: ["Aislamiento térmico en ambientes", "Pausas activas en ambientes temperados", "Indumentaria térmica"],
  },
  {
    code: "F-05",
    name: "Radiación no ionizante / equipos láser o UV de laboratorio",
    category: "FISICO",
    defaultRiskEvent: "Exposición ocular o dérmica a radiación UV/láser en análisis",
    defaultConsequence: "Lesión retiniana, quemaduras oculares",
    suggestedControls: ["Cabinas con enclavamiento de seguridad", "Señalización de radiación y PETS", "Gafas con filtro específico de longitud de onda"],
  },

  // C. QUÍMICOS
  {
    code: "Q-01",
    name: "Reactivos químicos corrosivos, ácidos, bases o solventes (Labs / Teñido)",
    category: "QUIMICO",
    defaultRiskEvent: "Salpicadura, contacto dérmico/ocular o inhalación de vapores",
    defaultConsequence: "Quemaduras químicas, intoxicación aguda, daño respiratorio",
    suggestedControls: ["Campana extractora de gases y ducha lavaojos", "Hojas de Datos de Seguridad (MSDS/FDS) y rotulado SGA", "Guantes de nitrilo, lentes herméticos y respirador"],
  },
  {
    code: "Q-02",
    name: "Polvos orgánicos y fibras textiles (alpaca, lana, algodón)",
    category: "QUIMICO",
    defaultRiskEvent: "Inhalación de material particulado respirable",
    defaultConsequence: "Rinitis alérgica, asma ocupacional, bisinosis",
    suggestedControls: ["Sistema de extracción localizada y ventilación", "Limpieza por aspiración (no soplado)", "Respirador N95 / media cara con filtro P100"],
  },
  {
    code: "Q-03",
    name: "Humos metálicos de soldadura y estaño (Mecatrónica / Electrónica)",
    category: "QUIMICO",
    defaultRiskEvent: "Inhalación de humos metálicos y gases de soldadura",
    defaultConsequence: "Irritación de vías respiratorias, fiebre de humos metálicos",
    suggestedControls: ["Extractor localizado de humos", "Ventilación cruzada", "Respirador para humos metálicos"],
  },
  {
    code: "Q-04",
    name: "Cilindros de gases comprimidos (oxígeno, acetileno, nitrógeno, argón)",
    category: "QUIMICO",
    defaultRiskEvent: "Caída de cilindro, ruptura de válvula o fuga de gas a presión",
    defaultConsequence: "Efecto proyectil, incendio, asfixia por desplazamiento de oxígeno",
    suggestedControls: ["Cadenas de sujeción doble y capuchón protector", "Almacenamiento segregado y ventilado", "Manómetros calibrados y guantes"],
  },

  // D. BIOLÓGICOS
  {
    code: "B-01",
    name: "Microorganismos, muestras biológicas, cultivos o aguas residuales",
    category: "BIOLOGICO",
    defaultRiskEvent: "Exposición o contagio por agentes biológicos (bacterias, hongos, virus)",
    defaultConsequence: "Infecciones dérmicas, gastrointestinales o respiratorias",
    suggestedControls: ["Cabina de bioseguridad y autoclave", "Protocolo RC-SBQR y segregación de residuos biocontaminados", "Mandil, guantes de látex/nitrilo y mascarilla"],
  },
  {
    code: "B-02",
    name: "Manipulación de alimentos crudos o residuos orgánicos (Planta Piloto / Comedor)",
    category: "BIOLOGICO",
    defaultRiskEvent: "Contaminación cruzada o exposición a patógenos alimentarios",
    defaultConsequence: "Enfermedades transmitidas por alimentos (ETA), infecciones",
    suggestedControls: ["Programa BPM y POES vigente", "Control de cadena de frío y lavado de manos", "Indumentaria sanitaria completa (cofia, mandil, mascarilla)"],
  },

  // E. ERGONÓMICOS Y PSICOSOCIALES
  {
    code: "E-01",
    name: "Posturas forzadas o sedestación prolongada frente a pantallas (PVD)",
    category: "ERGONOMICO",
    defaultRiskEvent: "Sobrecarga postural y movimientos repetitivos",
    defaultConsequence: "Lumbalgia, cervicalgia, síndrome del túnel carpiano",
    suggestedControls: ["Sillas ergonómicas regulables y monitores a altura ocular", "Pausas activas cada 2 horas y capacitación ergonómica"],
  },
  {
    code: "E-02",
    name: "Manipulación manual de cargas pesadas (insumos, equipos, sacos)",
    category: "ERGONOMICO",
    defaultRiskEvent: "Sobreesfuerzo físico por levantamiento inadecuado",
    defaultConsequence: "Hernia discal, distensiones musculares, lumbalgia aguda",
    suggestedControls: ["Carretillas o coches hidráulicos", "Límite máximo R.M. 375-2008-TR (25 kg varones / 15 kg mujeres)", "Capacitación en técnica de levantamiento"],
  },
  {
    code: "P-01",
    name: "Trabajo rutinario, monotonía, jornadas sin descanso o sobrecarga académica/administrativa",
    category: "PSICOSOCIAL",
    defaultRiskEvent: "Fatiga física/mental y estrés ocupacional por monotonía o extensión horaria",
    defaultConsequence: "Estrés laboral, fatiga / cansancio crónico, síndrome de desgaste",
    suggestedControls: ["Automatización de trámites repetitivos", "Rotación frecuente de personal y pausas programadas", "Programa institucional de bienestar psicológico"],
  },
  {
    code: "P-02",
    name: "Falla de comunicación, falta de coordinación, tensión interpersonal o acoso psicológico (Mobbing)",
    category: "PSICOSOCIAL",
    defaultRiskEvent: "Comportamiento de riesgo, personal sin información operativa o tensión mental",
    defaultConsequence: "Estrés laboral, fatiga mental, incremento de errores operativos",
    suggestedControls: ["Canales digitales trazables de coordinación operativa", "Protocolos de comunicación SST, inducción continua y comité de convivencia", "N/A"],
  },

  // F. EMERGENCIAS / NATURALES
  {
    code: "M-01",
    name: "Movimientos telúricos (sismos), lluvias torrenciales / inundaciones o tormentas eléctricas",
    category: "EMERGENCIA",
    defaultRiskEvent: "Aplastamiento, colapso no estructural, inundación o descarga atmosférica",
    defaultConsequence: "Traumatismos múltiples, aplastamiento, electrocución",
    suggestedControls: ["Pararrayos certificados, drenaje pluvial y anclaje sísmico", "Simulacros multipeligro y brigadas institucionales", "Botiquín y equipamiento de emergencia certificado"],
  },
];
