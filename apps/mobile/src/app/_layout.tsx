import { Pantalla, ProveedorDeTema, Texto, useTema } from '@facturador/ui';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { importarClientesDeAntes, preparacionDePrueba, registro } from '../composicion';
import { limpiarCompartidos } from '../infraestructura/compartidos';
import { ProveedorDeBloqueo } from '../seguridad/Bloqueo';
import { protegerLaPantalla } from '../seguridad/privacidadEnPantalla';
import { protegerElTeclado } from '../seguridad/tecladoPrivado';

export default function LayoutRaiz() {
  // Solo el build de las pruebas espera algo: cargar el emisor de prueba antes de la primera pantalla.
  const [preparada, setPreparada] = useState(preparacionDePrueba === undefined);
  const [falloDePrueba, setFalloDePrueba] = useState<string>();

  useEffect(() => {
    preparacionDePrueba
      ?.catch((error: unknown) => {
        // Solo en el build de pruebas: el mensaje dice el paso y no lleva datos reales.
        const mensaje = error instanceof Error ? error.message : 'emisor de prueba';
        registro.error(mensaje, error);
        setFalloDePrueba(mensaje);
      })
      .finally(() => {
        setPreparada(true);
      });
  }, []);

  useEffect(() => {
    void protegerLaPantalla();
    protegerElTeclado();
    importarClientesDeAntes();
    // Los PDF compartidos llevan datos de clientes sin cifrar: no se dejan en la caché.
    try {
      limpiarCompartidos();
    } catch (error) {
      registro.error('no se pudieron limpiar los archivos compartidos', error);
    }
  }, []);

  return (
    <ProveedorDeTema>
      <ProveedorDeBloqueo>
        {falloDePrueba ? <FalloDePrueba mensaje={falloDePrueba} /> : preparada && <Navegacion />}
      </ProveedorDeBloqueo>
    </ProveedorDeTema>
  );
}

function Navegacion() {
  const { colores } = useTema();

  // El fondo de la ventana se ve detrás de las transiciones y del teclado: tiene que seguir al tema.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colores.background);
  }, [colores.background]);

  return (
    <>
      <Stack
        screenOptions={{
          // Encabezado nativo de cada plataforma, con los colores del tema.
          headerStyle: { backgroundColor: colores.background },
          headerTintColor: colores.onSurface,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colores.background },
        }}
      />
      <StatusBar style="auto" />
    </>
  );
}

/**
 * Solo en el build de pruebas: sin los datos de prueba la app no sirve para probar, así que en vez
 * de abrirla vacía se avisa. Cerrarla y abrirla de nuevo vuelve a intentar la carga.
 */
function FalloDePrueba({ mensaje }: { readonly mensaje: string }) {
  const { colores } = useTema();
  return (
    <Pantalla style={estilos.fallo}>
      <Texto variante="titulo">No se pudieron cargar los datos de prueba</Texto>
      <Texto variante="cuerpo">
        Cerrá la app del todo y volvé a abrirla. Si vuelve a pasar, mandá este detalle:
      </Texto>
      <Texto variante="detalle" selectable style={{ color: colores.error }}>
        {mensaje}
      </Texto>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fallo: { justifyContent: 'center', gap: 16 },
});
