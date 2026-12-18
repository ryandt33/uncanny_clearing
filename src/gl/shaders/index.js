// GLSL chunks, keyed by the names the program builder asks for.
// common/scene/post/mat are shared preambles; *.vs / *.fs are stage bodies.
import common from './common.glsl?raw';
import compFs from './comp.fs.glsl?raw';
import dofFs from './dof.fs.glsl?raw';
import downFs from './down.fs.glsl?raw';
import finalFs from './final.fs.glsl?raw';
import sstFs from './sst.fs.glsl?raw';
import kuwFs from './kuw.fs.glsl?raw';
import plFs from './pl.fs.glsl?raw';
import pmFs from './pm.fs.glsl?raw';
import paperG from './paper.glsl?raw';
import styFs from './sty.fs.glsl?raw';
import flowerFs from './flower.fs.glsl?raw';
import flowerVs from './flower.vs.glsl?raw';
import giFs from './gi.fs.glsl?raw';
import grassFs from './grass.fs.glsl?raw';
import grassVs from './grass.vs.glsl?raw';
import impFs from './imp.fs.glsl?raw';
import impVs from './imp.vs.glsl?raw';
import leafFs from './leaf.fs.glsl?raw';
import leafVs from './leaf.vs.glsl?raw';
import lfFs from './lf.fs.glsl?raw';
import mat from './mat.glsl?raw';
import meterFs from './meter.fs.glsl?raw';
import n3Fs from './n3.fs.glsl?raw';
import nrmFs from './nrm.fs.glsl?raw';
import panoFs from './pano.fs.glsl?raw';
import partFs from './part.fs.glsl?raw';
import partVs from './part.vs.glsl?raw';
import pebbleFs from './pebble.fs.glsl?raw';
import pebbleVs from './pebble.vs.glsl?raw';
import plantFs from './plant.fs.glsl?raw';
import plantVs from './plant.vs.glsl?raw';
import post from './post.glsl?raw';
import pyrFs from './pyr.fs.glsl?raw';
import shmmFs from './shmm.fs.glsl?raw';
import fldFs from './fld.fs.glsl?raw';
import flddFs from './fldd.fs.glsl?raw';
import fldqFs from './fldq.fs.glsl?raw';
import fldwFs from './fldw.fs.glsl?raw';
import fldrFs from './fldr.fs.glsl?raw';
import fldlFs from './fldl.fs.glsl?raw';
import svolFs from './svol.fs.glsl?raw';
import raysFs from './rays.fs.glsl?raw';
import scene from './scene.glsl?raw';
import shroomFs from './shroom.fs.glsl?raw';
import shroomVs from './shroom.vs.glsl?raw';
import skylightFs from './skylight.fs.glsl?raw';
import skyFs from './sky.fs.glsl?raw';
import skyVs from './sky.vs.glsl?raw';
import solidFs from './solid.fs.glsl?raw';
import solidVs from './solid.vs.glsl?raw';
import taaFs from './taa.fs.glsl?raw';
import texFs from './tex.fs.glsl?raw';
import treeFs from './tree.fs.glsl?raw';
import treeVs from './tree.vs.glsl?raw';
import upFs from './up.fs.glsl?raw';
import volFs from './vol.fs.glsl?raw';
import waterFs from './water.fs.glsl?raw';
import waterVs from './water.vs.glsl?raw';

export const SHADERS = {
  common: common,
  'comp.fs': compFs,
  'dof.fs': dofFs,
  'down.fs': downFs,
  'final.fs': finalFs,
  'sst.fs': sstFs,
  'kuw.fs': kuwFs,
  'pl.fs': plFs,
  paper: paperG,
  'pm.fs': pmFs,
  'sty.fs': styFs,
  'flower.fs': flowerFs,
  'flower.vs': flowerVs,
  'gi.fs': giFs,
  'grass.fs': grassFs,
  'grass.vs': grassVs,
  'imp.fs': impFs,
  'imp.vs': impVs,
  'leaf.fs': leafFs,
  'leaf.vs': leafVs,
  'lf.fs': lfFs,
  mat: mat,
  'meter.fs': meterFs,
  'n3.fs': n3Fs,
  'nrm.fs': nrmFs,
  'pano.fs': panoFs,
  'part.fs': partFs,
  'part.vs': partVs,
  'pebble.fs': pebbleFs,
  'pebble.vs': pebbleVs,
  'plant.fs': plantFs,
  'plant.vs': plantVs,
  post: post,
  'pyr.fs': pyrFs,
  'shmm.fs': shmmFs,
  'fld.fs': fldFs,
  'fldd.fs': flddFs,
  'fldq.fs': fldqFs,
  'fldw.fs': fldwFs,
  'fldr.fs': fldrFs,
  'fldl.fs': fldlFs,
  'svol.fs': svolFs,
  'rays.fs': raysFs,
  scene: scene,
  'shroom.fs': shroomFs,
  'shroom.vs': shroomVs,
  'skylight.fs': skylightFs,
  'sky.fs': skyFs,
  'sky.vs': skyVs,
  'solid.fs': solidFs,
  'solid.vs': solidVs,
  'taa.fs': taaFs,
  'tex.fs': texFs,
  'tree.fs': treeFs,
  'tree.vs': treeVs,
  'up.fs': upFs,
  'vol.fs': volFs,
  'water.fs': waterFs,
  'water.vs': waterVs,
};
