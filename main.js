"use strict";

var obsidian = require("obsidian");

// Même règle que regle.js. BRAT n'écrit que ce fichier,
// manifest.json, et styles.css s'il existe.
var DOSSIERS = ["indices", "lieuxV2", "question", "élémentremarquable"];

function cheminConcerne(path) {
  if (!path) return false;
  var norm = String(path).replace(/\\/g, "/");
  if (!norm.endsWith(".md")) return false;
  var i;
  for (i = 0; i < DOSSIERS.length; i++) {
    if (norm.indexOf(DOSSIERS[i] + "/") === 0) return true;
  }
  return false;
}

// true seulement quand la fiche se lit encore À traiter.
// Une case cochée, ou un statut déjà posé, bloque l'écriture.
function doitEcrire(fm) {
  if (!fm) return true;
  if (fm.galeja_a_verifier === true) return false;
  var statut = fm.galeja_statut;
  if (statut === undefined || statut === null) return true;
  if (typeof statut !== "string") return false;
  var texte = statut.trim();
  if (texte === "" || texte === "À traiter") return true;
  return false;
}

module.exports = class GalejaOuverture extends obsidian.Plugin {
  onload() {
    var plugin = this;
    this.attentes = [];
    this.enCours = {};
    this.registerEvent(this.app.workspace.on("file-open", function (file) {
      if (!file) return;
      var path = file.path;
      // Un embed déclenche aussi file-open. On attend la fin du geste,
      // puis on n'écrit que si ce fichier est la feuille active.
      var timer = window.setTimeout(function () {
        plugin.retirerAttente(timer);
        plugin.aLouverture(path);
      }, 0);
      this.attentes.push(timer);
    }.bind(this)));
  }

  onunload() {
    var i;
    for (i = 0; i < this.attentes.length; i++) window.clearTimeout(this.attentes[i]);
    this.attentes = [];
  }

  retirerAttente(timer) {
    var i = this.attentes.indexOf(timer);
    if (i >= 0) this.attentes.splice(i, 1);
  }

  async aLouverture(path) {
    var actif = this.app.workspace.getActiveFile();
    if (!actif || actif.path !== path) return;
    if (!cheminConcerne(path)) return;
    if (this.enCours[path]) return;
    var cache = this.app.metadataCache.getFileCache(actif);
    var fm = cache ? cache.frontmatter : null;
    if (fm && !doitEcrire(fm)) return;
    this.enCours[path] = true;
    try {
      await this.app.fileManager.processFrontMatter(actif, function (frontmatter) {
        if (!doitEcrire(frontmatter)) return;
        frontmatter.galeja_statut = "En cours";
      });
    } catch (erreur) {
      console.error("galeja-ouverture", erreur);
    } finally {
      delete this.enCours[path];
    }
  }
};
