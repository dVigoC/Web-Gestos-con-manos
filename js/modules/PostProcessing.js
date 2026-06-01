import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export class PostProcessing {
    constructor(renderer, scene, camera) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        
        this.setupComposer();
    }

    setupComposer() {
        this.composer = new EffectComposer(this.renderer);
        
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);
        
        // BLOOM EXTREMO para máximo brillo
        this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            2.2,  // strength MUY ALTO
            0.7,  // radius aumentado
            0.15  // threshold muy bajo
        );
        
        this.bloomPass.threshold = 0.15;
        this.bloomPass.strength = 2.2;
        this.bloomPass.radius = 0.7;
        
        this.composer.addPass(this.bloomPass);
    }

    render() {
        this.composer.render();
    }

    onResize() {
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }
}
