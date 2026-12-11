#!/usr/bin/env bash
# Compila el APK del perfil `prueba` con EAS y lo deja como borrador de Release en GitHub, con su
# huella SHA-256. El borrador solo lo ven quienes administran el repo: publicarlo es un paso aparte
# y a mano. Antes de subirlo comprueba que el APK sea nuestro: paquete, versión y firma.
#
# Uso, desde la raíz del repo, en main y sin cambios: bash publicacion/publicar-apk.sh
set -euo pipefail

PAQUETE='com.facturadorfacil.app'
NOMBRE='facturador-facil.apk'
# Huella del certificado con que EAS firma la app. Si cambia, las actualizaciones no se instalan
# encima: un APK con otra firma no se sube nunca.
FIRMA='f34eb716b70c6540ad2c83f458429bd14ff73da2bfc84ceec014d9466c579b84'

falla() {
  echo "Error: $*" >&2
  exit 1
}

raiz=$(git rev-parse --show-toplevel)
cd "$raiz"

[ "$(git branch --show-current)" = main ] || falla 'hay que estar en main'
[ -z "$(git status --porcelain)" ] || falla 'hay cambios sin commitear'
git fetch --quiet origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || falla 'main no está al día con GitHub'

version=$(node -p "require('./apps/mobile/app.json').expo.version")
etiqueta="v$version"
if gh release view "$etiqueta" > /dev/null 2>&1; then
  falla "ya existe la Release $etiqueta: subí version en apps/mobile/app.json"
fi

sdk=${ANDROID_HOME:-${LOCALAPPDATA:-}/Android/Sdk}
herramientas=$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)
[ -n "$herramientas" ] || falla "no se encontraron las build-tools de Android en $sdk"
apksigner="$herramientas/apksigner"
[ -f "$apksigner.bat" ] && apksigner="$apksigner.bat"
aapt2="$herramientas/aapt2"
[ -f "$aapt2.exe" ] && aapt2="$aapt2.exe"

echo "Compilando $etiqueta con el perfil prueba en EAS..."
resultado=$(cd apps/mobile && npx eas-cli build --profile prueba --platform android \
  --non-interactive --wait --json)
enlace=$(node -e '
  const [build] = JSON.parse(process.argv[1]);
  if (build?.status !== "FINISHED" || !build.artifacts?.buildUrl) process.exit(1);
  console.log(build.artifacts.buildUrl);
' "$resultado") || falla 'el build de EAS no terminó bien'

carpeta=$(mktemp -d)
trap 'rm -rf "$carpeta"' EXIT
apk="$carpeta/$NOMBRE"
curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 -o "$apk" "$enlace"

echo 'Comprobando el APK...'
datos=$("$aapt2" dump badging "$apk" | head -1)
case "$datos" in
  *"name='$PAQUETE'"*"versionName='$version'"*) ;;
  *) falla "el APK no es $PAQUETE $version: $datos" ;;
esac
firmas=$("$apksigner" verify --print-certs "$apk")
huellas=$(printf '%s\n' "$firmas" | grep -c 'certificate SHA-256 digest:' || true)
[ "$huellas" = 1 ] || falla "el APK tiene $huellas firmas y tiene que tener una"
printf '%s\n' "$firmas" | grep -q "certificate SHA-256 digest: $FIRMA" ||
  falla 'el APK no tiene nuestra firma'

(cd "$carpeta" && sha256sum "$NOMBRE" > "$NOMBRE.sha256")

notas="$carpeta/notas.md"
cat > "$notas" << EOF
APK para Android de Facturador Fácil $version.

**Cómo instalarlo:** abrí este enlace desde el teléfono, descargá \`$NOMBRE\` y abrilo. Si ya tenés
la app, tocá **Actualizar**: se instala encima sin perder el certificado ni los datos.

**Cómo comprobar que es el original:** la huella SHA-256 del archivo está en \`$NOMBRE.sha256\`, y el
certificado de la firma tiene la huella \`$FIRMA\`.
EOF

gh release create "$etiqueta" --draft --target main --title "Facturador Fácil $version" \
  --notes-file "$notas" --generate-notes "$apk" "$apk.sha256"

echo "Listo: borrador $etiqueta creado. Revisalo en GitHub y publicalo a mano."
