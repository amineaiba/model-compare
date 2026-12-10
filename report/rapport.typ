// Rapport du projet FD1. Compiler avec : typst compile rapport.typ
#set document(title: "model-compare : comparaison de modèles", author: ("AIBA", "MERIGHED"))
#set page(paper: "a4", margin: (x: 2.2cm, y: 2.4cm), numbering: "1")
#set text(font: "Fira Sans", size: 10.5pt, lang: "fr")
#set par(justify: true, leading: 0.7em)
#set heading(numbering: "1.1")
#show heading.where(level: 1): it => { v(0.8em); text(size: 15pt, fill: rgb("#1d4ed8"), it); v(0.3em) }
#show heading.where(level: 2): it => { v(0.4em); text(size: 12pt, it); v(0.1em) }
#show raw: set text(font: "DejaVu Sans Mono", size: 9pt)
#show figure.caption: set text(size: 9pt, fill: rgb("#475569"))
#set table(stroke: 0.5pt + rgb("#cbd5e1"), inset: 6pt)
#show table.cell.where(y: 0): set text(weight: "bold")

#let best(x) = text(weight: "bold", fill: rgb("#b45309"), x)
#let fig(path, caption, width: 100%) = figure(image("figures/" + path, width: width), caption: caption)

// ---------- Page de garde ----------
#page(numbering: none)[
  #align(center)[
    #text(size: 11pt)[Université des Sciences et de la Technologie Houari Boumediene (USTHB)]\
    #text(size: 11pt)[Département IA & SD — 4#super[e] année Ingénieur Software]
    #v(5cm)
    #text(size: 11pt, fill: rgb("#475569"))[Module : Fouille de Données 1 (FD1)]
    #v(0.4cm)
    #text(size: 26pt, weight: "bold")[model-compare]
    #v(0.2cm)
    #text(size: 15pt)[Comparaison visuelle et quantitative\ de méthodes de classification et de clustering]
    #v(5cm)
    #text(size: 12pt)[Réalisé par : *AIBA* et *MERIGHED*]
    #v(0.3cm)
    #text(size: 11pt)[Année universitaire 2026/2027]
  ]
]

#outline(title: "Sommaire", indent: auto)
#pagebreak()

= Introduction

La fouille de données cherche des informations utiles dans de grands ensembles de données. Pour un même jeu de données, plusieurs algorithmes sont possibles. Ils ne donnent pas les mêmes résultats.

L'objectif de ce projet est de construire une interface graphique qui compare plusieurs algorithmes sur les mêmes données. L'utilisateur charge un jeu de données, choisit les algorithmes et leurs paramètres, puis l'application :
- lance tous les algorithmes ;
- calcule les métriques d'évaluation ;
- affiche les résultats dans des tableaux et des graphiques ;
- indique le meilleur modèle.

L'application couvre les deux familles vues en cours :
- *apprentissage supervisé (classification)* : KNN (TP5) et Naive Bayes (TP6) ;
- *apprentissage non supervisé (clustering)* : K-Means, K-Medoids (TP2), AGNES, DIANA et DBSCAN (TP3).

Le sujet demande tous les algorithmes de clustering vus en TP et deux algorithmes de classification parmi ceux des TP5 à TP7. Nous avons choisi KNN et Naive Bayes.

= Architecture

L'application a deux parties :
- un *backend* en Python (FastAPI + scikit-learn) qui charge les données, entraîne les modèles et calcule les métriques ;
- un *frontend* web (React + Tailwind + Plotly) qui affiche l'interface et les graphiques.

Le frontend envoie les données et les paramètres au backend en JSON. Le backend répond avec les résultats.

#figure(
  table(
    columns: (auto, 1fr),
    align: (left, left),
    [Route], [Rôle],
    [`GET /api/datasets`], [Liste des jeux de données intégrés],
    [`GET /api/datasets/{id}`], [Contenu d'un jeu intégré],
    [`POST /api/datasets/upload`], [Import d'un fichier CSV ou ARFF],
    [`POST /api/classify`], [Entraîne et évalue les classifieurs],
    [`POST /api/cluster`], [Lance les algorithmes de clustering],
    [`POST /api/cluster/elbow`], [Courbe d'elbow (K-Means, k = 1 à 10)],
    [`POST /api/cluster/dendrogram`], [Dendrogramme (AGNES)],
  ),
  caption: [Routes de l'API],
)

```
model-compare/
├── backend/            FastAPI + scikit-learn
│   ├── app/services/   datasets.py, classification.py, clustering.py,
│   │                   medoids_diana.py (K-Medoids et DIANA)
│   └── tests/          tests automatiques (pytest)
├── frontend/           React + Vite + Tailwind + Plotly
│   └── src/components/ panneaux, tableaux et graphiques
└── report/             ce rapport
```

= Données et prétraitement

== Sources de données

L'utilisateur peut choisir un jeu intégré ou importer son propre fichier :

#table(
  columns: (auto, auto, auto, 1fr),
  [Jeu], [Lignes], [Attributs], [Description],
  [Iris], [150], [4], [3 espèces de fleurs],
  [Wine], [178], [13], [3 cépages, mesures chimiques],
  [Breast cancer], [569], [30], [tumeur bénigne ou maligne],
  [Moons], [300], [2], [deux demi-lunes, difficile pour K-Means],
)

L'import accepte les fichiers *CSV* (séparateur `,` ou `;` détecté automatiquement) et *ARFF* (format de Weka, utilisé dans les TP). Le symbole `?` est lu comme une valeur manquante. Nous avons testé l'import avec les fichiers du module : `diabetes.arff`, `heart.csv`, `hepatitis.csv`, `lymph.arff`, `contact-lenses.arff`, etc.

== Étapes du prétraitement

Avant l'entraînement, le backend applique ces étapes :
+ *Colonne cible* : pour la classification, l'utilisateur choisit la colonne à prédire. Pour le clustering, cette colonne est mise de côté (elle sert seulement au calcul de l'ARI).
+ *Attributs numériques* : une colonne est numérique si au moins 80 % de ses valeurs sont des nombres.
+ *Attributs nominaux* : une colonne texte avec au plus 20 valeurs différentes est transformée en colonnes 0/1 (encodage _one-hot_). Exemple : `couleur` devient `couleur=rouge`, `couleur=vert`, etc. Les autres colonnes texte (identifiants, noms) sont ignorées.
+ *Valeurs manquantes* : remplacées par la moyenne de la colonne.
+ *Normalisation* (option) : chaque colonne est centrée et réduite (moyenne 0, écart-type 1). C'est important pour KNN, K-Means et DBSCAN, car ils utilisent des distances.

= Algorithmes

== Classification

#table(
  columns: (auto, 1fr, auto),
  [Algorithme], [Principe], [Paramètres],
  [KNN], [Un point reçoit la classe la plus fréquente parmi ses _k_ plus proches voisins.], [_k_ (1–25), poids],
  [Naive Bayes], [Applique le théorème de Bayes en supposant les attributs indépendants (lois gaussiennes).], [aucun],
)

Les données sont séparées en un ensemble d'entraînement et un ensemble de test (30 % par défaut). La séparation est _stratifiée_ : chaque classe garde la même proportion dans les deux ensembles.

== Clustering

#table(
  columns: (auto, 1fr, auto),
  [Algorithme], [Principe], [Paramètres],
  [K-Means], [Place _k_ centres, puis les déplace jusqu'à ce que chaque point soit proche de son centre.], [_k_ (2–10)],
  [K-Medoids], [Comme K-Means, mais chaque centre est un vrai point des données (le médoïde) : le point dont la somme des distances aux autres membres du groupe est minimale.], [_k_ (2–10)],
  [AGNES], [Clustering hiérarchique ascendant : chaque point est un groupe, puis on fusionne les deux groupes les plus proches, encore et encore.], [_k_, lien (ward, complet, moyen, simple)],
  [DIANA], [Clustering hiérarchique descendant : un seul groupe au départ, puis on coupe le groupe le plus large (plus grand diamètre) en deux, jusqu'à avoir _k_ groupes.], [_k_ (2–10)],
  [DBSCAN], [Cherche les zones denses. Un point isolé devient du bruit.], [rayon _eps_, nombre min de points],
)

scikit-learn ne propose ni K-Medoids ni DIANA. Nous les avons donc écrits nous-mêmes avec NumPy, en reprenant le code des TP2 et TP3 (fichier `medoids_diana.py`). K-Medoids utilise une initialisation _k-medoids++_ et garde le meilleur de 10 essais. DIANA commence chaque coupe par le point le plus éloigné en moyenne (le groupe « dissident »), puis y ajoute les points plus proches de ce groupe que du reste.

= Métriques d'évaluation

== Classification

Les métriques sont calculées sur l'ensemble de test. Pour plusieurs classes, nous prenons la moyenne _macro_ : la moyenne simple des scores de chaque classe.

$ "Accuracy" = "prédictions correctes" / "total" #h(2em) "Précision" = "VP" / ("VP" + "FP") #h(2em) "Rappel" = "VP" / ("VP" + "FN") $

$ F_1 = 2 dot ("Précision" dot "Rappel") / ("Précision" + "Rappel") $

Le *meilleur modèle* est celui qui a le plus grand F1. Le F1 tient compte des classes rares, alors que l'accuracy peut être trompeuse quand les classes sont déséquilibrées. La matrice de confusion montre aussi le détail des erreurs.

== Clustering

- *Silhouette* (de −1 à 1, plus grand = mieux) : pour chaque point, compare la distance moyenne à son propre groupe ($a$) et au groupe voisin le plus proche ($b$) : $s = (b - a) / max(a, b)$.
- *Davies-Bouldin* (plus petit = mieux) : rapport entre la dispersion dans les groupes et la distance entre les groupes.
- *Calinski-Harabasz* (plus grand = mieux) : rapport entre la variance entre les groupes et la variance dans les groupes.
- *ARI* (Adjusted Rand Index, de 0 à 1 environ) : compare les groupes trouvés avec les vraies classes, quand elles existent. 1 veut dire un accord parfait, 0 un résultat aléatoire.

Le *meilleur modèle* est choisi par la silhouette, car dans un vrai problème de clustering, les vraies classes sont inconnues. Un modèle qui met plus de la moitié des points dans le bruit ne peut pas gagner : sa silhouette est calculée sur trop peu de points. L'ARI sert seulement à vérifier ce choix sur nos jeux de test. Pour DBSCAN, les métriques internes sont calculées sans les points de bruit.

= Interface

L'écran est divisé en deux zones :
- *à gauche* : le panneau de contrôle en trois étapes (1. données, 2. algorithmes avec leurs curseurs, 3. réglages) et le bouton « Compare » ;
- *à droite* : les résultats. En haut, un classement des modèles : le gagnant, son score, et une barre par modèle. Juste en dessous, le tableau de toutes les métriques. Ensuite viennent les graphiques, puis un aperçu des données (« 150 rows · 4 features · 3 classes · 0 missing »).

Un onglet en haut permet de passer de la classification au clustering. Chaque algorithme garde la même couleur partout (panneau, classement, graphiques). Un bouton dans la barre du haut passe en mode sombre ; par défaut, l'application suit le réglage du système.

#fig("desktop-start.png", [Écran d'accueil : jeu Iris chargé, aperçu des données et histogramme par classe])

La page s'adapte aussi aux petits écrans (téléphone) : les panneaux passent les uns sous les autres.

#fig("mobile-start.png", [Version mobile], width: 38%)

== Éléments demandés dans le sujet

#table(
  columns: (1fr, 1fr),
  [Demande du sujet], [Dans l'application],
  [Chargement des données], [4 jeux intégrés + import CSV/ARFF],
  [Sélection et paramétrage], [cases à cocher, curseurs, menus],
  [Nuage de points 2D/3D], [projection ACP, bascule 2D/3D, centroïdes],
  [Courbe d'elbow], [inertie et silhouette pour k = 1 à 10],
  [Dendrogramme], [AGNES, 30 dernières fusions],
  [Histogramme], [attribut au choix, coloré par classe ou cluster ; tailles des clusters],
  [Tableaux de comparaison], [classement avec barres + tableau des métriques, meilleure valeur en gras],
  [Contrôles], [boutons, menus, curseurs, filtres (colonne cible, algorithmes)],
)

= Résultats et analyse

Tous les résultats ci-dessous utilisent les paramètres par défaut de l'application, la normalisation activée et une graine aléatoire fixe (42), donc ils sont reproductibles.

== Classification

#figure(
  table(
    columns: (auto, auto, auto, auto, auto, auto),
    align: (left, left, right, right, right, right),
    [Jeu], [Modèle], [Accuracy], [Précision], [Rappel], [F1],
    table.cell(rowspan: 2)[Iris], [KNN (k=5)], [0,911], [0,930], [0,911], [0,910],
    [Naive Bayes], best[0,911], best[0,916], best[0,911], best[0,911],
    table.cell(rowspan: 2)[Wine], [KNN (k=5)], [0,944], [0,944], [0,952], [0,944],
    [Naive Bayes], best[1,000], best[1,000], best[1,000], best[1,000],
    table.cell(rowspan: 2)[Breast cancer], [KNN (k=5)], best[0,965], best[0,973], best[0,953], best[0,962],
    [Naive Bayes], [0,936], [0,939], [0,923], [0,930],
  ),
  caption: [Résultats de classification (30 % de test). En orange : le meilleur modèle.],
)

#fig("cls-table.png", [Classement et tableau des métriques dans l'application (Iris)])

#grid(columns: 2, gutter: 10pt,
  fig("cls-metrics.png", [Métriques par modèle (Iris)]),
  fig("cls-confusion.png", [Matrice de confusion du meilleur modèle (Iris)]),
)

*Analyse :*
- *Aucun modèle ne gagne partout.* Naive Bayes gagne sur Wine, KNN sur Breast cancer. Sur Iris, les deux ont la même accuracy (0,911) et Naive Bayes gagne de très peu au F1 : c'est presque une égalité. C'est la raison d'être de l'application : il faut tester plusieurs modèles sur chaque jeu.
- *Wine et Naive Bayes :* les 13 mesures chimiques suivent à peu près des lois normales et sont peu liées entre elles. L'hypothèse de Naive Bayes est donc presque vraie, d'où 100 % sur le test.
- *Breast cancer et KNN :* avec 30 attributs normalisés, les tumeurs d'une même classe sont proches dans l'espace. KNN en profite. Naive Bayes, lui, suppose les attributs indépendants, alors que beaucoup de ces mesures sont liées (rayon, périmètre, aire).
- *Iris :* les erreurs viennent toutes de la confusion entre _versicolor_ et _virginica_ (4 erreurs pour chaque modèle). _Setosa_ est toujours bien classée, car elle est bien séparée des deux autres.
- Les écarts sont parfois petits (2 %). Avec un ensemble de test de 45 lignes (Iris), une seule erreur change l'accuracy de 2,2 %. Il faut donc rester prudent dans les conclusions.

== Clustering

#figure(
  table(
    columns: (auto, auto, auto, auto, auto, auto, auto, auto),
    align: (left, left, right, right, right, right, right, right),
    [Jeu], [Modèle], [Clusters], [Bruit], [Silh. ↑], [DB ↓], [CH ↑], [ARI ↑],
    table.cell(rowspan: 5)[Iris], [K-Means (k=3)], [3], [0], [0,480], [0,789], [157,4], [0,433],
    [K-Medoids (k=3)], [3], [0], [0,451], [0,832], [238,5], best[0,676],
    [AGNES (k=3, ward)], [3], [0], [0,447], [0,803], [222,7], [0,615],
    [DIANA (k=3)], [3], [0], [0,463], [0,832], [241,4], [0,592],
    [DBSCAN (eps=0,9)], [2], [4], best[0,598], best[0,569], best[277,7], [0,552],
    table.cell(rowspan: 5)[Wine], [K-Means (k=3)], [3], [0], [0,285], [1,389], best[70,9], best[0,897],
    [K-Medoids (k=3)], [3], [0], [0,268], [1,425], [67,1], [0,741],
    [AGNES (k=3, ward)], [3], [0], [0,277], [1,419], [67,6], [0,790],
    [DIANA (k=3)], [3], [0], [0,225], [1,541], [57,3], [0,556],
    [DBSCAN (eps=2,3)], [2], [42], best[0,331], best[1,182], [70,5], [0,384],
    table.cell(rowspan: 5)[Moons], [K-Means (k=2)], [2], [0], [0,491], [0,812], best[412,6], [0,443],
    [K-Medoids (k=2)], [2], [0], [0,491], [0,812], [408,8], [0,507],
    [AGNES (k=2, ward)], [2], [0], [0,457], [0,853], [342,1], [0,650],
    [DIANA (k=2)], [2], [0], best[0,492], best[0,811], [412,4], [0,470],
    [DBSCAN (eps=0,3)], [2], [1], [0,383], [1,026], [255,7], best[0,993],
  ),
  caption: [Résultats de clustering. Silh. = silhouette, DB = Davies-Bouldin, CH = Calinski-Harabasz.],
)

#grid(columns: 2, gutter: 10pt,
  fig("clu-scatter-kmeans.png", [K-Means (k=3) sur Moons : coupe les lunes]),
  fig("clu-scatter-dbscan.png", [DBSCAN sur Moons : retrouve les deux lunes]),
)

#fig("clu-scatter-kmedoids.png", [K-Medoids (k=3) sur Moons : les croix sont les médoïdes, de vrais points des données], width: 70%)

*Analyse :*
- *Moons montre la limite des métriques internes.* K-Means, K-Medoids et DIANA ont presque la même silhouette (environ 0,49), mais ils coupent tous les lunes avec une ligne droite (ARI entre 0,44 et 0,51). DBSCAN retrouve presque exactement les deux lunes (ARI = 0,993), mais il a la plus mauvaise silhouette. La silhouette favorise les groupes ronds et compacts, alors que les lunes sont allongées. DBSCAN, lui, suit la densité et peut trouver des formes quelconques.
- *K-Means contre K-Medoids :* sur Iris, K-Medoids retrouve mieux les espèces (ARI 0,676 contre 0,433). Sur Wine, c'est l'inverse. Le médoïde est un vrai point, donc il est moins sensible aux valeurs extrêmes, mais il est plus lent ($O(n^2)$ distances).
- *AGNES contre DIANA :* les deux sont hiérarchiques, mais en sens inverse. Sur nos jeux, AGNES (ward) donne un meilleur ARI que DIANA. DIANA prend ses décisions de haut en bas : une mauvaise première coupe ne peut plus être corrigée.
- *Wine :* K-Means retrouve bien les 3 cépages (ARI = 0,897). DBSCAN a une meilleure silhouette, mais seulement parce qu'il met 42 points (24 %) dans le bruit, et ces points ne comptent pas dans le score. Il faut donc toujours regarder la colonne « Bruit » avec la silhouette.
- *Iris :* la silhouette préfère 2 groupes. En effet, _versicolor_ et _virginica_ se chevauchent, donc les données forment surtout 2 « nuages ». La courbe d'elbow le montre aussi : la silhouette est maximale à k = 2 (0,582).
- *Paramètres de DBSCAN :* le bon _eps_ dépend du nombre d'attributs. Sur Moons (2 attributs), eps = 0,3 marche bien. Sur Wine (13 attributs), les distances sont plus grandes et il faut eps ≈ 2,3. Avec eps = 0,3, tous les points de Wine deviennent du bruit.

#grid(columns: 2, gutter: 10pt,
  fig("clu-elbow.png", [Courbe d'elbow (Moons)]),
  fig("clu-dendrogram.png", [Dendrogramme AGNES (Moons)]),
)

#fig("clu-scatter-3d.png", [Nuage de points 3D (Wine, K-Means, projection ACP) avec les centroïdes], width: 85%)

= Tests

Le backend a 22 tests automatiques (pytest). Ils vérifient :
- chaque route de l'API et le format des erreurs (toujours `{"error": {"code", "message"}}`) ;
- les 7 algorithmes et leurs métriques (dont K-Medoids et DIANA sur Iris) ;
- l'import CSV (séparateur `;`, valeurs `?`) et ARFF ;
- l'encodage one-hot des colonnes texte ;
- les cas limites : paramètre invalide, algorithme inconnu, un seul cluster, données trop petites.

L'interface a été testée dans un navigateur sur ordinateur (1280×800) et sur mobile (390×844), sans erreur dans la console.

= Conclusion

Nous avons réalisé une application web qui compare deux algorithmes de classification et cinq algorithmes de clustering sur les mêmes données, avec des tableaux, des graphiques et le choix automatique du meilleur modèle.

Les résultats montrent deux idées importantes :
+ *aucun algorithme n'est le meilleur partout* : le bon choix dépend des données ;
+ *une seule métrique ne suffit pas*, surtout en clustering : la silhouette peut préférer un mauvais découpage (Moons) ou être trompée par le bruit (DBSCAN sur Wine).

Pistes d'amélioration : validation croisée (k-fold) pour des scores plus stables, recherche automatique des meilleurs paramètres, et d'autres algorithmes (arbres de décision C4.5/CART, SVM, forêts aléatoires).

= Annexe : lancer l'application

```bash
# backend
cd backend && uv sync
uv run uvicorn app.main:app --port 8000

# frontend (autre terminal)
cd frontend && npm install && npm run dev
```

Puis ouvrir http://localhost:5173. Le code source est sur GitHub : `github.com/amineaiba/model-compare`.
