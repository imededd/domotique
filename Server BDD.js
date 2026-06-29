const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const bcrypt = require('bcrypt');

const app = express();

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'domotique_app'
});

db.connect((err) => {
  if (err) throw err;
  console.log('Connecte a la base de donnees MySQL');
});

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

app.post('/upload', upload.single('ImgProfil'), (req, res) => {
  if (!req.file) {
    return res.status(400).send('Aucun fichier envoye');
  }
  const query = 'INSERT INTO images (file_path, utilisateur_id) VALUES (?, ?)';
  db.query(query, [req.file.path, req.body.utilisateur_id], (err) => {
    if (err) return res.status(500).send('Erreur lors de l\'upload de l\'image');
    res.status(200).send('Image uploadee avec succes');
  });
});

app.post('/login', (req, res) => {
  const { username, MotDePasse } = req.body;
  const query = 'SELECT * FROM utilisateurs WHERE username = ? AND MotDePasse = ?';
  db.query(query, [username, MotDePasse], (err, result) => {
    if (err) return res.status(500).send('Erreur lors de l\'authentification');
    if (result.length > 0) {
      res.status(200).send({ role: result[0].Role });
    } else {
      res.status(401).send('Nom d\'utilisateur ou mot de passe incorrect');
    }
  });
});

app.route('/Utilisateur')
  .get((req, res) => {
    db.query('SELECT * FROM utilisateurs', (err, results) => {
      if (err) return res.status(500).send('Erreur lors de la recuperation des utilisateurs');
      res.json(results);
    });
  })
  .post((req, res) => {
    const { Nom, Prenom, Email, username, MotDePasse, Role } = req.body;
    const query = 'INSERT INTO utilisateurs (Nom, Prenom, Email, username, MotDePasse, Role) VALUES (?, ?, ?, ?, ?, ?)';
    db.query(query, [Nom, Prenom, Email, username, MotDePasse, Role], (err) => {
      if (err) return res.status(500).send('Erreur lors de l\'ajout de l\'utilisateur');
      res.status(200).send('Utilisateur ajoute avec succes');
    });
  });

app.route('/Utilisateur/:id')
  .delete((req, res) => {
    db.query('DELETE FROM utilisateurs WHERE id = ?', [req.params.id], (err) => {
      if (err) return res.status(500).send('Erreur lors de la suppression de l\'utilisateur');
      res.status(200).send('Utilisateur supprime avec succes');
    });
  });

app.route('/pieces')
  .get((req, res) => {
    db.query('SELECT * FROM pieces', (err, results) => {
      if (err) throw err;
      res.json(results);
    });
  })
  .post((req, res) => {
    const { nom } = req.body;
    db.query('INSERT INTO pieces (nom) VALUES (?)', [nom], (err, result) => {
      if (err) throw err;
      res.json({ id: result.insertId, nom });
    });
  });

app.route('/pieces/:id')
  .put((req, res) => {
    const { nom } = req.body;
    db.query('UPDATE pieces SET nom = ? WHERE id = ?', [nom, req.params.id], (err) => {
      if (err) throw err;
      res.sendStatus(200);
    });
  })
  .delete((req, res) => {
    db.query('DELETE FROM pieces WHERE id = ?', [req.params.id], (err) => {
      if (err) throw err;
      res.sendStatus(200);
    });
  });

app.route('/appareils')
  .get((req, res) => {
    db.query('SELECT * FROM appareils', (err, results) => {
      if (err) throw err;
      res.json(results);
    });
  })
  .post((req, res) => {
    const { nom, piece_id, type, mqtt_topic } = req.body;
    const query = 'INSERT INTO appareils (nom, piece_id, type, mqtt_topic, etat) VALUES (?, ?, ?, ?, 0)';
    db.query(query, [nom, piece_id || null, type || 'autre', mqtt_topic || ''], (err, result) => {
      if (err) throw err;
      res.json({ id: result.insertId, nom, piece_id: piece_id || null, type: type || 'autre', mqtt_topic: mqtt_topic || '', etat: 0 });
    });
  });

app.route('/appareils/:id')
  .put((req, res) => {
    const { nom, piece_id, type, mqtt_topic } = req.body;
    const query = 'UPDATE appareils SET nom = ?, piece_id = ?, type = ?, mqtt_topic = ? WHERE id = ?';
    db.query(query, [nom, piece_id || null, type || 'autre', mqtt_topic || '', req.params.id], (err) => {
      if (err) throw err;
      res.sendStatus(200);
    });
  })
  .delete((req, res) => {
    db.query('DELETE FROM appareils WHERE id = ?', [req.params.id], (err) => {
      if (err) throw err;
      res.sendStatus(200);
    });
  });

app.put('/appareils/:id/etat', (req, res) => {
  const { etat } = req.body;
  db.query('UPDATE appareils SET etat = ? WHERE id = ?', [etat ? 1 : 0, req.params.id], (err) => {
    if (err) throw err;
    res.sendStatus(200);
  });
});

app.route('/utilisateur_appareils')
  .post((req, res) => {
    const { utilisateur_id, appareil_id } = req.body;
    db.query('INSERT INTO utilisateur_appareils (utilisateur_id, appareil_id) VALUES (?, ?)', [utilisateur_id, appareil_id], (err) => {
      if (err) throw err;
      res.sendStatus(200);
    });
  })
  .delete((req, res) => {
    const { utilisateur_id, appareil_id } = req.body;
    db.query('DELETE FROM utilisateur_appareils WHERE utilisateur_id = ? AND appareil_id = ?', [utilisateur_id, appareil_id], (err) => {
      if (err) throw err;
      res.sendStatus(200);
    });
  });

app.get('/dashboard', (req, res) => {
  const query = `
    SELECT pieces.id AS piece_id, pieces.nom AS piece,
           appareils.id AS appareil_id, appareils.nom AS appareil,
           appareils.type AS type, appareils.mqtt_topic AS mqtt_topic, appareils.etat AS etat
    FROM pieces
    LEFT JOIN appareils ON pieces.id = appareils.piece_id
  `;
  db.query(query, (err, results) => {
    if (err) throw err;
    res.json(results);
  });
});

app.get('/profil', (req, res) => {
  const userId = 1;
  db.query('SELECT * FROM utilisateurs WHERE id = ?', [userId], (error, results) => {
    if (error) return res.status(500).send(error);
    res.json(results[0]);
  });
});

app.post('/profils/login', (req, res) => {
  const { id, MotDePasse } = req.body;
  const query = 'SELECT * FROM utilisateurs WHERE id = ?';
  db.query(query, [id], (err, result) => {
    if (err) return res.status(500).send('Erreur lors de l\'authentification');
    if (result.length > 0) {
      const user = result[0];
      bcrypt.compare(MotDePasse, user.MotDePasse, (err, match) => {
        if (err) return res.status(500).send('Erreur lors de l\'authentification');
        if (match) {
          res.status(200).send({ message: 'Connexion reussie', role: user.Role });
        } else {
          res.status(401).send('Mot de passe incorrect');
        }
      });
    } else {
      res.status(401).send('Utilisateur non trouve');
    }
  });
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Serveur demarre sur le port ${PORT}`);
});
