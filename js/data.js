/* Données du site : à adapter (pôles, formations, contact) */
window.ISI_DATA = {
  CONTACT_EMAIL: 'contact@groupeisi.example',
  POLES: [
    { id: 'informatique', nom: 'INFORMATIQUE', sous: 'Développement & Digital' },
    { id: 'gestion',      nom: 'GESTION',      sous: 'Finance & Entreprise' },
    { id: 'commerce',     nom: 'COMMERCE',     sous: 'Marketing & Vente' },
    { id: 'reseaux',      nom: 'RÉSEAUX',      sous: 'Systèmes & Télécoms' }
  ],
  FORMATIONS: [
    { id: 1, pole: 'informatique', nom: 'Génie Logiciel',
      desc: "Conception et développement d'applications web et mobiles, bases de données, méthodes agiles.",
      niveau: 'Licence', duree: '3 ans' },
    { id: 2, pole: 'informatique', nom: 'Informatique Appliquée à la Gestion des Entreprises (IAGE)',
      desc: "Informatique au service de la gestion : systèmes d'information, ERP, bases de données.",
      niveau: 'Licence', duree: '3 ans' },
    { id: 3, pole: 'gestion', nom: 'Comptabilité & Finance',
      desc: "Comptabilité, fiscalité, contrôle de gestion et outils de pilotage financier.",
      niveau: 'Licence', duree: '3 ans' },
    { id: 4, pole: 'gestion', nom: 'Gestion des Ressources Humaines',
      desc: "Recrutement, paie, droit du travail et développement des compétences.",
      niveau: 'Licence', duree: '3 ans' },
    { id: 5, pole: 'commerce', nom: 'Marketing Digital',
      desc: "Stratégie digitale, réseaux sociaux, communication et analyse de données clients.",
      niveau: 'Licence', duree: '3 ans' },
    { id: 6, pole: 'commerce', nom: 'Commerce International',
      desc: "Import-export, logistique, négociation et réglementation douanière.",
      niveau: 'Licence', duree: '3 ans' },
    { id: 7, pole: 'reseaux', nom: 'Réseaux & Télécommunications',
      desc: "Architecture réseau, administration système, sécurité et infrastructures télécoms.",
      niveau: 'Licence', duree: '3 ans' },
    { id: 8, pole: 'reseaux', nom: 'Cybersécurité',
      desc: "Protection des systèmes d'information, audit, cryptographie et gestion des risques.",
      niveau: 'Master', duree: '2 ans' }
  ]
};