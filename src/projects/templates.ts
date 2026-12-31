import { newDevice, newFloor, newGroup, newProject, newRoom, projectKindLabels, type ProjectKind } from './model'

interface TemplateFloor {
  name: string
  rooms: readonly { name: string; groups: readonly string[] }[]
}

const templates: Record<Exclude<ProjectKind, 'other'>, readonly TemplateFloor[]> = {
  apartment: [{
    name: 'Этаж квартиры',
    rooms: [
      { name: 'Жилые комнаты', groups: ['Освещение', 'Розетки'] },
      { name: 'Кухня', groups: ['Освещение', 'Розетки кухни'] },
      { name: 'Санузел', groups: ['Освещение'] },
    ],
  }],
  house: [{
    name: 'Первый этаж',
    rooms: [
      { name: 'Жилая зона', groups: ['Освещение', 'Розетки'] },
      { name: 'Кухня', groups: ['Розетки кухни'] },
      { name: 'Техническое помещение', groups: ['Инженерное оборудование'] },
    ],
  }],
  garage: [{
    name: 'Уровень гаража',
    rooms: [{ name: 'Гараж', groups: ['Освещение', 'Розетки', 'Привод ворот'] }],
  }],
  workshop: [{
    name: 'Уровень мастерской',
    rooms: [
      { name: 'Рабочая зона', groups: ['Освещение', 'Розетки', 'Станки'] },
      { name: 'Вспомогательная зона', groups: ['Вентиляция'] },
    ],
  }],
  industrial: [{
    name: 'Уровень производства',
    rooms: [
      { name: 'Производственный участок', groups: ['Освещение', 'Технологическое оборудование'] },
      { name: 'Вспомогательные помещения', groups: ['Вентиляция', 'Розетки обслуживания'] },
    ],
  }],
}

export function createTemplateProject(kind: ProjectKind) {
  const project = newProject(kind)
  if (kind === 'other') return project
  return {
    ...project,
    name: projectKindLabels[kind],
    voltage1V: '',
    voltage3V: '',
    floors: templates[kind].map((floor) => ({
      ...newFloor(),
      name: floor.name,
      rooms: floor.rooms.map((room) => ({
        ...newRoom(),
        name: room.name,
        groups: room.groups.map((name) => ({
          ...newGroup(),
          name,
          phase: 'unassigned' as const,
          devices: [newDevice()],
        })),
      })),
    })),
  }
}
