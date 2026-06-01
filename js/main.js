import * as THREE from 'three';
import { SceneManager } from './modules/SceneManager.js';
import { NebulaSystem } from './modules/NebulaSystem.js';
import { PostProcessing } from './modules/PostProcessing.js';
import { GestureDetector } from './modules/GestureDetector.js';


class NebulaApp {
    constructor() {
        this.container = document.getElementById('container');
        this.explosionForce = 0.0;
        this.targetExplosionForce = 0.0;
        this.handPositionX = 0.0;
        
        this.init();
        this.setupAudio();
    }

    setupAudio() {
        this.bgMusic = document.getElementById('bg-music');
        
        // Intentar reproducir automáticamente
        const playAudio = () => {
            this.bgMusic.play().then(() => {
                console.log('🎵 Audio iniciado');
            }).catch(err => {
                console.log('⚠️ Click en la pantalla para activar audio');
            });
        };
        
        // Intentar reproducir al cargar
        playAudio();
        
        // Fallback: reproducir al primer click del usuario
        const playOnInteraction = () => {
            this.bgMusic.play();
            document.removeEventListener('click', playOnInteraction);
            document.removeEventListener('touchstart', playOnInteraction);
        };
        
        document.addEventListener('click', playOnInteraction);
        document.addEventListener('touchstart', playOnInteraction);
        
        // Controlar volumen (opcional)
        this.bgMusic.volume = 0.5; // 50% de volumen
    }

    async init() {
        this.sceneManager = new SceneManager(this.container);
        this.nebulaSystem = new NebulaSystem();
        this.sceneManager.scene.add(this.nebulaSystem.container);
        
        this.postProcessing = new PostProcessing(
            this.sceneManager.renderer,
            this.sceneManager.scene,
            this.sceneManager.camera
        );
        
        this.gestureDetector = new GestureDetector();
        await this.gestureDetector.init();
        
        this.gestureDetector.onGestureUpdate = (force, handX) => {
            this.targetExplosionForce = force;
            this.handPositionX = handX;
        };
        
        this.animate();
        window.addEventListener('resize', () => this.onWindowResize());
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        
        this.explosionForce += (this.targetExplosionForce - this.explosionForce) * 0.1;
        
        this.nebulaSystem.update(this.explosionForce, this.handPositionX);
        
        this.postProcessing.render();
    }

    onWindowResize() {
        this.sceneManager.onResize();
        this.postProcessing.onResize();
    }
}

new NebulaApp();
