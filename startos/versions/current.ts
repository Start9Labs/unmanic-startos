import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '0.4.1:1',
  releaseNotes: {
    en_US:
      'Unmanic can now process media on StartOS shared volumes. Every volume you give Unmanic access to is mounted at /mnt/volumes under its name, the same path Sonarr, Radarr, qBittorrent and Jellyfin use, and a file manager is no longer required. If you rename a volume in StartOS, your libraries and pending tasks follow it. Requires StartOS 0.4.3 or later.',
    es_ES:
      'Unmanic ahora puede procesar contenido multimedia en volúmenes compartidos de StartOS. Cada volumen al que dé acceso a Unmanic se monta en /mnt/volumes con su nombre, la misma ruta que usan Sonarr, Radarr, qBittorrent y Jellyfin, y ya no hace falta un gestor de archivos. Si cambia el nombre de un volumen en StartOS, sus bibliotecas y tareas pendientes lo siguen. Requiere StartOS 0.4.3 o posterior.',
    de_DE:
      'Unmanic kann jetzt Medien auf geteilten StartOS-Volumes verarbeiten. Jedes Volume, auf das Sie Unmanic Zugriff geben, wird unter /mnt/volumes mit seinem Namen eingebunden, demselben Pfad, den Sonarr, Radarr, qBittorrent und Jellyfin verwenden, und ein Dateimanager ist nicht mehr nötig. Wenn Sie ein Volume in StartOS umbenennen, folgen ihm Ihre Bibliotheken und ausstehenden Aufgaben. Erfordert StartOS 0.4.3 oder neuer.',
    pl_PL:
      'Unmanic może teraz przetwarzać multimedia na woluminach współdzielonych StartOS. Każdy wolumin, do którego przyznasz Unmanic dostęp, jest montowany w /mnt/volumes pod swoją nazwą, tą samą ścieżką, której używają Sonarr, Radarr, qBittorrent i Jellyfin, a menedżer plików nie jest już wymagany. Jeśli zmienisz nazwę woluminu w StartOS, biblioteki i oczekujące zadania podążą za nią. Wymaga StartOS 0.4.3 lub nowszego.',
    fr_FR:
      'Unmanic peut désormais traiter les médias sur des volumes partagés StartOS. Chaque volume auquel vous donnez accès à Unmanic est monté sous /mnt/volumes avec son nom, le même chemin que celui utilisé par Sonarr, Radarr, qBittorrent et Jellyfin, et un gestionnaire de fichiers n’est plus nécessaire. Si vous renommez un volume dans StartOS, vos bibliothèques et tâches en attente le suivent. Nécessite StartOS 0.4.3 ou ultérieur.',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
