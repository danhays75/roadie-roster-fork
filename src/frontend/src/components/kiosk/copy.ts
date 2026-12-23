import { useI18n } from "@/hooks/useI18n";
import type { Locale } from "@/lib/copy";

/**
 * Copy keys for the shared hat-size vocabulary. The stored value is the plain
 * size string ("One size", "S/M", "L/XL"); this maps it to its translated label
 * so the kiosk and the review step render the same wording.
 */
export const HAT_SIZE_COPY_KEYS: Record<string, string> = {
  "One size": "hat.oneSize",
  "S/M": "hat.sm",
  "L/XL": "hat.lxl",
};

/** Translate a stored hat-size value, falling back to the raw value. */
export function hatSizeLabel(
  value: string,
  t: (key: string) => string,
  keys: Record<string, string> = HAT_SIZE_COPY_KEYS,
): string {
  const key = keys[value];
  return key ? t(key) : value;
}

/**
 * Kiosk-scoped copy. The shared dictionary in `lib/copy.ts` is owned by the
 * foundation; these keys live here so the kiosk flow stays self-contained.
 */
const kioskCopy: Record<Locale, Record<string, string>> = {
  en: {
    "lang.label": "Choose your language",
    "welcome.title": "Welcome to the team",
    "welcome.body":
      "Apply to join the crew. It takes about five minutes — we'll ask for a photo, your details, when you can work, and your signature.",
    "welcome.point1": "Tell us about yourself",
    "welcome.point2": "Take a quick photo",
    "welcome.point3": "Pick the shifts you want",
    "welcome.point4": "Sign with your finger",
    "welcome.start": "Accept the Position",
    "welcome.legendaryMain": "Let's Become Legendary",
    "welcome.legendarySub": "(accept position)",
    "welcome.privacy":
      "Your answers go straight to the hiring team. Nothing is shared with the next person who uses this kiosk.",

    progressLabel: "Application progress",
    "step.photo": "Photo",
    "step.details": "About you",
    "step.contact": "Contact",
    "step.availability": "Availability",
    "step.signature": "Signature",
    "step.review": "Review",

    "photo.title": "Take your photo",
    "photo.body":
      "Look at the camera and take a clear photo of your face. You can retake it as many times as you like.",
    "photo.previewAlt": "Your captured photo",
    "photo.capture": "Take photo",
    "photo.retake": "Retake photo",
    "photo.remove": "Remove photo",
    "photo.switchToBack": "Use back camera",
    "photo.switchToFront": "Use front camera",
    "photo.useFile": "Upload a photo instead",
    "photo.uploadChoice": "Upload from phone",
    "photo.uploadHint":
      "Pick a photo from your phone's library, or take a new one.",
    "photo.tooLarge":
      "That photo is over 20 MB. Choose a smaller photo or take one with the camera.",
    "photo.unreadable":
      "We couldn't read that photo. Try another one, or take a photo with the camera.",
    "photo.uploadError": "We couldn't open that photo. Please try again.",
    "photo.idle": "Starting the camera…",
    "photo.starting": "Getting the camera ready…",
    "photo.unsupported": "This device has no camera. Upload a photo instead.",
    "photo.error.permission":
      "We need camera permission to take your photo. Allow access and try again, or upload a photo instead.",
    "photo.error.generic":
      "We couldn't start the camera. Try again or upload a photo instead.",
    "photo.noteLabel": "Photo status",
    "photo.noteHint":
      "A photo is required. Take one with the camera or upload one from your phone.",
    "photo.ready": "Photo captured and ready to submit.",
    "photo.notReady": "No photo captured yet.",

    "photo.crop.title": "Adjust photo",
    "photo.crop.body":
      "Zoom and drag to frame the face inside the square. The saved photo is square.",
    "photo.crop.zoom": "Zoom",
    "photo.crop.reset": "Reset",
    "photo.crop.cancel": "Cancel",
    "photo.crop.save": "Save photo",
    "photo.crop.retake": "Retake photo",
    "photo.crop.upload": "Upload photo",
    "photo.crop.guide": "Head and shoulders guide",
    "photo.crop.saving": "Saving photo…",
    "photo.crop.error": "We couldn't save that photo. Try again.",
    "photo.crop.alt": "Photo to crop",
    "photo.crop.cameraUnsupported":
      "This device has no camera. Upload a photo instead.",
    "photo.crop.cameraStarting": "Starting the camera…",
    "photo.crop.capture": "Take photo",
    "photo.crop.switchCamera": "Switch camera",

    "details.title": "Tell us about you",
    "details.body":
      "These answers help the hiring team get to know you. Only your name and the position you want are required.",
    "field.name": "Full name",
    "field.firstName": "First name",
    "field.lastName": "Last name",
    "field.preferredName": "Preferred name",
    "field.preferredNameHint": "What should we call you?",
    "field.hometown": "Born in (Town)",
    "field.position": "Position hired for",
    "field.positionPlaceholder": "Select a position",
    "field.ppClass": "Pick your P&P class",
    "field.ppClassPlaceholder": "Select a class",
    "field.ppClassSeatsLeft": "{count} seats left",
    "field.ppClassSeatLeft": "1 seat left",
    "field.ppClassFull": "Full",
    "field.ppClassPast": "(past)",
    "field.shirtSize": "Shirt size",
    "field.hatSize": "Hat size",
    "hat.oneSize": "One size",
    "hat.sm": "S/M",
    "hat.lxl": "L/XL",
    "manager.sizes.title": "Uniform sizes",
    "manager.sizes.body":
      "Shirt and hat sizes are not contact information and are visible to leaders.",
    "field.shiftsWanted": "Shifts wanted per week",
    "field.shiftsWantedHint": "How many shifts would you like each week?",
    "field.weekdayLunch": "Available for weekday lunch shifts?",
    "field.weekdayLunchHint":
      "Lunch shifts run during the day, Monday to Friday.",
    "field.hobbies": "What do you do on your day off?",
    "field.favoriteSnack": "Favorite candy",
    "field.favoriteSnackPlaceholder": "e.g. Snickers, Hot Cheetos",
    "field.candyOther": "Other",
    "field.favoriteSnackOther": "Type your favorite candy",
    "field.favoriteSnackOtherPlaceholder": "Type your favorite candy",
    "field.searchPlaceholder": "Search…",
    "field.noMatches": "No matches",
    "field.favoriteTeam": "Favorite sports team",
    "field.favoriteTeamPlaceholder": "e.g. LSU Tigers, Saints",
    "field.favoriteDrink": "Favorite drink",
    "field.favoriteDrinkPlaceholder": "Soda, energy drink, or coffee order",
    "field.drinkOther": "Other",
    "field.favoriteDrinkOther": "Type your favorite drink",
    "field.favoriteDrinkOtherPlaceholder": "Type your favorite drink",
    "field.favoriteColor": "Favorite color",
    "field.favoriteColorPlaceholder": "e.g. Navy blue",
    "field.funFact": "Fun fact",
    "field.goalHere": "Your goal here",
    "field.selectPlaceholder": "Select…",

    "contact.title": "How can we reach you?",
    "contact.body":
      "We use these details to schedule your interview and reach someone in an emergency.",
    "field.email": "Email",
    "field.is18OrOlder": "Are you 18 or older?",
    "field.is21OrOlder": "Are you 21 or older?",
    "field.ageHint": "Some roles have age requirements.",

    "availability.title": "When can you work?",
    "availability.body":
      "Tap the shifts you can work, then tell us the earliest you can come in and the latest you can stay each day. Shifts can start as early as 6 AM. We close at 11 PM, and closing roadies may stay until about 1 AM to finish their closing work.",
    "availability.times.title": "Earliest and latest times",
    "availability.times.body":
      "Optional. Pick the earliest you can start and the latest you can stay for each day you tapped.",
    "availability.times.earliest": "Earliest I can start",
    "availability.times.latest": "Latest I can work until",
    "availability.times.anyTime": "Any time",
    "availability.times.notGiven": "No times",
    "availability.times.invalid": "Latest must be later than earliest.",
    "availability.times.clear": "Clear times",
    "availability.day": "Day",
    "availability.am": "AM",
    "availability.pm": "PM",
    "availability.available": "Yes",
    "availability.unavailable": "No",
    "availability.selected": "{count} shifts selected",
    "availability.noneSelected": "No shifts selected",
    "availability.summary.times": "{earliest} to {latest}",
    "availability.summary.timesNotGiven": "Times not given",
    "weekday.wed": "Wednesday",
    "weekday.thu": "Thursday",
    "weekday.fri": "Friday",
    "weekday.sat": "Saturday",
    "weekday.sun": "Sunday",
    "weekday.mon": "Monday",
    "weekday.tue": "Tuesday",
    "kiosk.weekday.wed": "Wednesday",
    "kiosk.weekday.thu": "Thursday",
    "kiosk.weekday.fri": "Friday",
    "kiosk.weekday.sat": "Saturday",
    "kiosk.weekday.sun": "Sunday",
    "kiosk.weekday.mon": "Monday",
    "kiosk.weekday.tue": "Tuesday",

    "signature.title": "Sign your availability",
    "signature.body":
      "Draw your signature in the box with your finger or a stylus to confirm the shifts you selected.",
    "signature.canvasLabel": "Signature drawing area",
    "signature.prompt": "Draw your signature above.",
    "signature.captured": "Signature captured.",
    "signature.clear": "Clear",
    "signature.signAsTest": "Sign as Test",

    "review.title": "Check your answers",
    "review.body":
      "Review everything below. Use Back to fix anything before you submit.",
    "roadie.field.followUpManager": "Follow-up manager",
    "roadie.field.followUpManagerNone": "Not assigned",
    "review.photo": "Photo",
    "review.photoReady": "Captured",
    "review.signature": "Signature",
    "review.signatureReady": "Signed",

    "success.title": "Application submitted",
    "success.body":
      "Thank you! The hiring team will review your application and reach out soon.",
    "success.next": "Start a new application",
    "success.auto":
      "This screen clears automatically so the next person starts fresh.",

    next: "Next",
    back: "Back",
    cancel: "Cancel",
    submit: "Submit application",
    submitting: "Submitting…",

    "common.none": "Not provided",
    "common.yes": "Yes",
    "common.no": "No",
    "common.retry": "Retry",

    "error.photoRequired":
      "Add a photo to continue. Take one with the camera or upload one from your phone.",
    "error.nameRequired": "Enter your full name.",
    "error.firstNameRequired": "Enter your first name.",
    "error.lastNameRequired": "Enter your last name.",
    "error.positionRequired": "Select the position you're hired for.",
    "error.ppClassRequired": "Pick your P&P class.",
    "error.emailInvalid": "Enter a valid email address.",
    "error.age18Required": "Answer whether you are 18 or older.",
    "error.age21Required": "Answer whether you are 21 or older.",
    "error.shiftsRange": "Enter a number of shifts between 0 and 7.",
    "error.availabilityRequired": "Select at least one shift.",
    "error.signatureRequired": "Draw your signature to continue.",
    "error.submit": "We couldn't submit your application. Please try again.",
    "error.photoShrink":
      "We couldn't prepare your photo. Please take a new one with the camera — your other answers are saved.",
    "error.details": "Details",
  },
  es: {
    "lang.label": "Elige tu idioma",
    "welcome.title": "Bienvenido al equipo",
    "welcome.body":
      "Solicita unirte al equipo. Toma unos cinco minutos: pediremos una foto, tus datos, cuándo puedes trabajar y tu firma.",
    "welcome.point1": "Cuéntanos sobre ti",
    "welcome.point2": "Toma una foto rápida",
    "welcome.point3": "Elige los turnos que quieres",
    "welcome.point4": "Firma con el dedo",
    "welcome.start": "Aceptar el puesto",
    "welcome.legendaryMain": "Vamos a ser legendarios",
    "welcome.legendarySub": "(aceptar puesto)",
    "welcome.privacy":
      "Tus respuestas van directo al equipo de contratación. Nada se comparte con la siguiente persona que use este quiosco.",

    progressLabel: "Progreso de la solicitud",
    "step.photo": "Foto",
    "step.details": "Sobre ti",
    "step.contact": "Contacto",
    "step.availability": "Disponibilidad",
    "step.signature": "Firma",
    "step.review": "Revisar",

    "photo.title": "Toma tu foto",
    "photo.body":
      "Mira a la cámara y toma una foto clara de tu rostro. Puedes repetirla cuantas veces quieras.",
    "photo.previewAlt": "Tu foto capturada",
    "photo.capture": "Tomar foto",
    "photo.retake": "Repetir foto",
    "photo.remove": "Quitar foto",
    "photo.switchToBack": "Usar cámara trasera",
    "photo.switchToFront": "Usar cámara frontal",
    "photo.useFile": "Subir una foto en su lugar",
    "photo.uploadChoice": "Subir foto del teléfono",
    "photo.uploadHint":
      "Elige una foto de la galería de tu teléfono o toma una nueva.",
    "photo.tooLarge":
      "Esa foto pesa más de 20 MB. Elige una foto más pequeña o tómala con la cámara.",
    "photo.unreadable":
      "No pudimos leer esa foto. Prueba con otra o toma una foto con la cámara.",
    "photo.uploadError": "No pudimos abrir esa foto. Inténtalo de nuevo.",
    "photo.idle": "Iniciando la cámara…",
    "photo.starting": "Preparando la cámara…",
    "photo.unsupported":
      "Este dispositivo no tiene cámara. Sube una foto en su lugar.",
    "photo.error.permission":
      "Necesitamos permiso de cámara para tomar tu foto. Permite el acceso e inténtalo de nuevo, o sube una foto.",
    "photo.error.generic":
      "No pudimos iniciar la cámara. Inténtalo de nuevo o sube una foto.",
    "photo.noteLabel": "Estado de la foto",
    "photo.noteHint":
      "La foto es obligatoria. Tómala con la cámara o súbela desde tu teléfono.",
    "photo.ready": "Foto capturada y lista para enviar.",
    "photo.notReady": "Aún no se ha capturado ninguna foto.",

    "photo.crop.title": "Ajustar foto",
    "photo.crop.body":
      "Acerca y arrastra para encuadrar el rostro dentro del cuadrado. La foto guardada es cuadrada.",
    "photo.crop.zoom": "Zoom",
    "photo.crop.reset": "Restablecer",
    "photo.crop.cancel": "Cancelar",
    "photo.crop.save": "Guardar foto",
    "photo.crop.retake": "Tomar otra foto",
    "photo.crop.upload": "Subir foto",
    "photo.crop.guide": "Guía de cabeza y hombros",
    "photo.crop.saving": "Guardando foto…",
    "photo.crop.error": "No pudimos guardar esa foto. Inténtalo de nuevo.",
    "photo.crop.alt": "Foto para recortar",
    "photo.crop.cameraUnsupported":
      "Este dispositivo no tiene cámara. Sube una foto en su lugar.",
    "photo.crop.cameraStarting": "Iniciando la cámara…",
    "photo.crop.capture": "Tomar foto",
    "photo.crop.switchCamera": "Cambiar cámara",

    "details.title": "Cuéntanos sobre ti",
    "details.body":
      "Estas respuestas ayudan al equipo a conocerte. Solo tu nombre y el puesto que quieres son obligatorios.",
    "field.name": "Nombre completo",
    "field.firstName": "Nombre",
    "field.lastName": "Apellido",
    "field.preferredName": "Nombre preferido",
    "field.preferredNameHint": "¿Cómo te llamamos?",
    "field.hometown": "Nacido en (ciudad)",
    "field.position": "Puesto contratado",
    "field.positionPlaceholder": "Selecciona un puesto",
    "field.ppClass": "Elige tu clase de P&P",
    "field.ppClassPlaceholder": "Selecciona una clase",
    "field.ppClassSeatsLeft": "{count} lugares disponibles",
    "field.ppClassSeatLeft": "1 lugar disponible",
    "field.ppClassFull": "Llena",
    "field.ppClassPast": "(pasada)",
    "field.shirtSize": "Talla de camiseta",
    "field.hatSize": "Talla de gorra",
    "hat.oneSize": "Talla única",
    "hat.sm": "S/M",
    "hat.lxl": "L/XL",
    "manager.sizes.title": "Tallas de uniforme",
    "manager.sizes.body":
      "Las tallas de camiseta y gorra no son datos de contacto y son visibles para los líderes.",
    "field.shiftsWanted": "Turnos por semana",
    "field.shiftsWantedHint": "¿Cuántos turnos quieres cada semana?",
    "field.weekdayLunch": "¿Disponible para turnos de almuerzo?",
    "field.weekdayLunchHint":
      "Los turnos de almuerzo son de día, de lunes a viernes.",
    "field.hobbies": "¿Qué haces en tu día libre?",
    "field.favoriteSnack": "Dulce favorito",
    "field.favoriteSnackPlaceholder": "ej. Snickers, Hot Cheetos",
    "field.candyOther": "Otro",
    "field.favoriteSnackOther": "Escribe tu dulce favorito",
    "field.favoriteSnackOtherPlaceholder": "Escribe tu dulce favorito",
    "field.searchPlaceholder": "Buscar…",
    "field.noMatches": "Sin coincidencias",
    "field.favoriteTeam": "Equipo deportivo favorito",
    "field.favoriteTeamPlaceholder": "ej. LSU Tigers, Saints",
    "field.favoriteDrink": "Bebida favorita",
    "field.favoriteDrinkPlaceholder": "Refresco, bebida energética o tu café",
    "field.drinkOther": "Otro",
    "field.favoriteDrinkOther": "Escribe tu bebida favorita",
    "field.favoriteDrinkOtherPlaceholder": "Escribe tu bebida favorita",
    "field.favoriteColor": "Color favorito",
    "field.favoriteColorPlaceholder": "ej. Azul marino",
    "field.funFact": "Dato curioso",
    "field.goalHere": "Tu meta aquí",
    "field.selectPlaceholder": "Selecciona…",

    "contact.title": "¿Cómo te contactamos?",
    "contact.body":
      "Usamos estos datos para programar tu entrevista y contactar a alguien en una emergencia.",
    "field.email": "Correo",
    "field.is18OrOlder": "¿Tienes 18 años o más?",
    "field.is21OrOlder": "¿Tienes 21 años o más?",
    "field.ageHint": "Algunos puestos tienen requisitos de edad.",

    "availability.title": "¿Cuándo puedes trabajar?",
    "availability.body":
      "Toca los turnos que puedes trabajar y dinos la hora más temprana a la que puedes llegar y la más tarde que puedas quedarte cada día. Los turnos pueden empezar desde las 6 AM. Cerramos a las 11 PM, y quienes cierran pueden quedarse hasta cerca de la 1 AM para terminar el trabajo de cierre.",
    "availability.times.title": "Horas de entrada y salida",
    "availability.times.body":
      "Opcional. Elige la hora más temprana a la que puedes llegar y la más tarde que puedes quedarte para cada día que tocaste.",
    "availability.times.earliest": "Hora más temprana a la que puedo llegar",
    "availability.times.latest": "Hora más tarde hasta la que puedo trabajar",
    "availability.times.anyTime": "Cualquier hora",
    "availability.times.notGiven": "Sin horario",
    "availability.times.invalid":
      "La hora de salida debe ser más tarde que la de entrada.",
    "availability.times.clear": "Borrar horario",
    "availability.day": "Día",
    "availability.am": "AM",
    "availability.pm": "PM",
    "availability.available": "Sí",
    "availability.unavailable": "No",
    "availability.selected": "{count} turnos seleccionados",
    "availability.noneSelected": "Ningún turno seleccionado",
    "availability.summary.times": "{earliest} a {latest}",
    "availability.summary.timesNotGiven": "Horario no indicado",
    "weekday.wed": "Miércoles",
    "weekday.thu": "Jueves",
    "weekday.fri": "Viernes",
    "weekday.sat": "Sábado",
    "weekday.sun": "Domingo",
    "weekday.mon": "Lunes",
    "weekday.tue": "Martes",
    "kiosk.weekday.wed": "Miércoles",
    "kiosk.weekday.thu": "Jueves",
    "kiosk.weekday.fri": "Viernes",
    "kiosk.weekday.sat": "Sábado",
    "kiosk.weekday.sun": "Domingo",
    "kiosk.weekday.mon": "Lunes",
    "kiosk.weekday.tue": "Martes",

    "signature.title": "Firma tu disponibilidad",
    "signature.body":
      "Dibuja tu firma en el recuadro con el dedo o un lápiz para confirmar los turnos que elegiste.",
    "signature.canvasLabel": "Área para dibujar la firma",
    "signature.prompt": "Dibuja tu firma arriba.",
    "signature.captured": "Firma capturada.",
    "signature.clear": "Borrar",
    "signature.signAsTest": "Firmar como prueba",

    "review.title": "Revisa tus respuestas",
    "review.body":
      "Revisa todo lo de abajo. Usa Atrás para corregir algo antes de enviar.",
    "roadie.field.followUpManager": "Gerente de seguimiento",
    "roadie.field.followUpManagerNone": "Sin asignar",
    "review.photo": "Foto",
    "review.photoReady": "Capturada",
    "review.signature": "Firma",
    "review.signatureReady": "Firmada",

    "success.title": "Solicitud enviada",
    "success.body":
      "¡Gracias! El equipo de contratación revisará tu solicitud y se comunicará pronto.",
    "success.next": "Comenzar una nueva solicitud",
    "success.auto":
      "Esta pantalla se limpia automáticamente para que la siguiente persona empiece de cero.",

    next: "Siguiente",
    back: "Atrás",
    cancel: "Cancelar",
    submit: "Enviar solicitud",
    submitting: "Enviando…",

    "common.none": "No proporcionado",
    "common.yes": "Sí",
    "common.no": "No",
    "common.retry": "Reintentar",

    "error.photoRequired":
      "Agrega una foto para continuar. Tómala con la cámara o súbela desde tu teléfono.",
    "error.nameRequired": "Ingresa tu nombre completo.",
    "error.firstNameRequired": "Ingresa tu nombre.",
    "error.lastNameRequired": "Ingresa tu apellido.",
    "error.positionRequired":
      "Selecciona el puesto para el que fuiste contratado.",
    "error.ppClassRequired": "Elige tu clase de P&P.",
    "error.emailInvalid": "Ingresa un correo válido.",
    "error.age18Required": "Responde si tienes 18 años o más.",
    "error.age21Required": "Responde si tienes 21 años o más.",
    "error.shiftsRange": "Ingresa un número de turnos entre 0 y 7.",
    "error.availabilityRequired": "Selecciona al menos un turno.",
    "error.signatureRequired": "Dibuja tu firma para continuar.",
    "error.submit": "No pudimos enviar tu solicitud. Inténtalo de nuevo.",
    "error.photoShrink":
      "No pudimos preparar tu foto. Toma una nueva con la cámara; tus otras respuestas están guardadas.",
    "error.details": "Detalles",
  },
};

/** Translate a kiosk-scoped key, interpolating `{name}` placeholders. */
export function useKioskCopy() {
  const { locale } = useI18n();
  const dict = kioskCopy[locale] ?? kioskCopy.en;
  return (key: string, vars?: Record<string, string | number>): string => {
    let value = dict[key] ?? kioskCopy.en[key] ?? key;
    if (vars) {
      for (const [name, replacement] of Object.entries(vars)) {
        value = value.replaceAll(`{${name}}`, String(replacement));
      }
    }
    return value;
  };
}
