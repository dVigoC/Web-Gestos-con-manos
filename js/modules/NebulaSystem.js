import * as THREE from 'three';

export class NebulaSystem {
    constructor() {
        this.container = new THREE.Group();
        this.particleCount = 25000;
        this.sphereRadius = 10;
        
        this.basePositions = [];
        this.normalVectors = [];
        this.particleVelocities = [];
        this.particlePhases = [];
        
        // NUEVO: Propiedades para brillo/fluctuación
        this.particleTwinkleSpeed = [];
        this.particleTwinklePhase = [];
        this.particleBaseSizes = [];
        
        this.trailParticles = [];
        this.maxTrailParticles = 500;
        this.emissionRate = 3;
        
        this.time = 0;
        this.handOffsetX = 0;
        this.explosionStartTime = 0;
        this.isExpanded = false;
        this.textParticles = [];
        this.textParticleVelocities = [];
        this.textActive = false;
        this.textDissolving = false;
        this.dissolveStartTime = 0;
        
        this.createParticles();
        this.createTrailParticles();
    }

    createParticles() {
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(this.particleCount * 3);
        const colors = new Float32Array(this.particleCount * 3);
        const sizes = new Float32Array(this.particleCount);
        const alphas = new Float32Array(this.particleCount);
        
        for (let i = 0; i < this.particleCount; i++) {
            const i3 = i * 3;
            
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const radius = this.sphereRadius * (0.75 + Math.random() * 0.45);
            
            const x = radius * Math.sin(phi) * Math.cos(theta);
            const y = radius * Math.sin(phi) * Math.sin(theta);
            const z = radius * Math.cos(phi);
            
            positions[i3] = x;
            positions[i3 + 1] = y;
            positions[i3 + 2] = z;
            
            this.basePositions.push(new THREE.Vector3(x, y, z));
            this.normalVectors.push(new THREE.Vector3(x, y, z).normalize());
            
            this.particleVelocities.push(new THREE.Vector3(
                (Math.random() - 0.5) * 0.015,
                (Math.random() - 0.5) * 0.015,
                (Math.random() - 0.5) * 0.015
            ));
            
            this.particlePhases.push(Math.random() * Math.PI * 2);
            
            // NUEVO: Propiedades únicas de brillo para cada partícula
            this.particleTwinkleSpeed.push(0.5 + Math.random() * 2.5); // Velocidad de parpadeo variada
            this.particleTwinklePhase.push(Math.random() * Math.PI * 2); // Fase inicial aleatoria
            
            const colorType = Math.random();
            let r, g, b;
            
            if (colorType < 0.33) {
                r = 0.2;
                g = 0.5 + Math.random() * 0.3;
                b = 1.0;
            } else if (colorType < 0.66) {
                r = 0.9 + Math.random() * 0.1;
                g = 0.1;
                b = 0.9 + Math.random() * 0.1;
            } else {
                r = 1.0;
                g = 0.8 + Math.random() * 0.2;
                b = 0.0;
            }
            
            colors[i3] = r;
            colors[i3 + 1] = g;
            colors[i3 + 2] = b;
            
            const sizeType = Math.random();
            let baseSize;
            if (sizeType < 0.85) {
                baseSize = 0.01 + Math.random() * 0.03;
            } else if (sizeType < 0.97) {
                baseSize = 0.04 + Math.random() * 0.04;
            } else {
                baseSize = 0.08 + Math.random() * 0.06;
            }
            
            sizes[i] = baseSize;
            this.particleBaseSizes.push(baseSize); // NUEVO: Guardar tamaño base
            
            alphas[i] = 0.9 + Math.random() * 0.1;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
        
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d');
        
        const gradient = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.1, 'rgba(255,255,255,0.95)');
        gradient.addColorStop(0.3, 'rgba(255,255,255,0.7)');
        gradient.addColorStop(0.6, 'rgba(255,255,255,0.3)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 16, 16);
        
        const sprite = new THREE.CanvasTexture(canvas);
        
        const material = new THREE.ShaderMaterial({
            uniforms: {
                pointTexture: { value: sprite },
                time: { value: 0.0 }
            },
            vertexShader: `
                attribute float size;
                attribute vec3 color;
                attribute float alpha;
                
                varying vec3 vColor;
                varying float vAlpha;
                
                void main() {
                    vColor = color;
                    vAlpha = alpha;
                    
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * (300.0 / -mvPosition.z);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                uniform sampler2D pointTexture;
                
                varying vec3 vColor;
                varying float vAlpha;
                
                void main() {
                    vec4 texColor = texture2D(pointTexture, gl_PointCoord);
                    gl_FragColor = vec4(vColor * 5.0, texColor.a * vAlpha);
                }
            `,
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false
        });
        
        this.particles = new THREE.Points(geometry, material);
        this.container.add(this.particles);
    }

    createTrailParticles() {
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(this.maxTrailParticles * 3);
        const colors = new Float32Array(this.maxTrailParticles * 3);
        const sizes = new Float32Array(this.maxTrailParticles);
        const alphas = new Float32Array(this.maxTrailParticles);
        
        positions.fill(0);
        colors.fill(0);
        sizes.fill(0);
        alphas.fill(0);
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
        
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d');
        
        const gradient = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.4, 'rgba(255,255,255,0.6)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 16, 16);
        
        const sprite = new THREE.CanvasTexture(canvas);
        
        const material = new THREE.ShaderMaterial({
            uniforms: {
                pointTexture: { value: sprite }
            },
            vertexShader: `
                attribute float size;
                attribute vec3 color;
                attribute float alpha;
                
                varying vec3 vColor;
                varying float vAlpha;
                
                void main() {
                    vColor = color;
                    vAlpha = alpha;
                    
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * (300.0 / -mvPosition.z);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                uniform sampler2D pointTexture;
                
                varying vec3 vColor;
                varying float vAlpha;
                
                void main() {
                    vec4 texColor = texture2D(pointTexture, gl_PointCoord);
                    gl_FragColor = vec4(vColor * 3.0, texColor.a * vAlpha);
                }
            `,
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false
        });
        
        this.trailParticlesMesh = new THREE.Points(geometry, material);
        this.container.add(this.trailParticlesMesh);
    }

    emitTrailParticles() {
        for (let i = 0; i < this.emissionRate; i++) {
            if (this.trailParticles.length >= this.maxTrailParticles) break;
            
            const randomIndex = Math.floor(Math.random() * this.particleCount);
            const basePos = this.basePositions[randomIndex].clone();
            
            basePos.applyEuler(this.container.rotation);
            
            const tangentialVel = new THREE.Vector3(
                -basePos.z * 0.008,
                basePos.y * 0.002,
                basePos.x * 0.008
            );
            
            const radialVel = basePos.clone().normalize().multiplyScalar(0.015);
            const velocity = tangentialVel.add(radialVel);
            
            const colorType = Math.random();
            let r, g, b;
            if (colorType < 0.33) {
                r = 0.2; g = 0.5 + Math.random() * 0.3; b = 1.0;
            } else if (colorType < 0.66) {
                r = 0.9; g = 0.1; b = 0.9;
            } else {
                r = 1.0; g = 0.8; b = 0.0;
            }
            
            this.trailParticles.push({
                position: basePos,
                velocity: velocity,
                life: 1.0,
                maxLife: 1.0,
                size: 0.02 + Math.random() * 0.04,
                color: new THREE.Vector3(r, g, b)
            });
        }
    }

    updateTrailParticles() {
        const positions = this.trailParticlesMesh.geometry.attributes.position.array;
        const colors = this.trailParticlesMesh.geometry.attributes.color.array;
        const sizes = this.trailParticlesMesh.geometry.attributes.size.array;
        const alphas = this.trailParticlesMesh.geometry.attributes.alpha.array;
        
        for (let i = this.trailParticles.length - 1; i >= 0; i--) {
            const particle = this.trailParticles[i];
            
            particle.position.add(particle.velocity);
            particle.velocity.y -= 0.0003;
            particle.velocity.multiplyScalar(0.98);
            particle.life -= 0.012;
            
            if (particle.life <= 0) {
                this.trailParticles.splice(i, 1);
            }
        }
        
        for (let i = 0; i < this.maxTrailParticles; i++) {
            const i3 = i * 3;
            
            if (i < this.trailParticles.length) {
                const particle = this.trailParticles[i];
                
                positions[i3] = particle.position.x;
                positions[i3 + 1] = particle.position.y;
                positions[i3 + 2] = particle.position.z;
                
                colors[i3] = particle.color.x;
                colors[i3 + 1] = particle.color.y;
                colors[i3 + 2] = particle.color.z;
                
                sizes[i] = particle.size;
                alphas[i] = particle.life / particle.maxLife;
            } else {
                positions[i3] = 0;
                positions[i3 + 1] = 0;
                positions[i3 + 2] = 0;
                alphas[i] = 0;
                sizes[i] = 0;
            }
        }
        
        this.trailParticlesMesh.geometry.attributes.position.needsUpdate = true;
        this.trailParticlesMesh.geometry.attributes.color.needsUpdate = true;
        this.trailParticlesMesh.geometry.attributes.size.needsUpdate = true;
        this.trailParticlesMesh.geometry.attributes.alpha.needsUpdate = true;
    }

    generateTextPositions(text) {
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        
        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.font = 'bold 120px Arial';
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, canvas.width / 2, canvas.height / 2);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;
        const positions = [];
        const velocities = [];
        
        for (let y = 0; y < canvas.height; y += 3) {
            for (let x = 0; x < canvas.width; x += 3) {
                const i = (y * canvas.width + x) * 4;
                const brightness = pixels[i];
                
                if (brightness > 128) {
                    const posX = (x - canvas.width / 2) * 0.08;
                    const posY = -(y - canvas.height / 2) * 0.08;
                    const posZ = (Math.random() - 0.5) * 1.5;
                    
                    positions.push(new THREE.Vector3(posX, posY, posZ));
                    
                    const windVel = new THREE.Vector3(
                        0.8 + Math.random() * 0.6,
                        0.3 + Math.random() * 0.5,
                        (Math.random() - 0.5) * 0.3
                    );
                    velocities.push(windVel);
                }
            }
        }
        
        return { positions, velocities };
    }

    update(explosionForce, handPositionX = 0) {
        this.time += 0.016;
        
        const positions = this.particles.geometry.attributes.position.array;
        const sizes = this.particles.geometry.attributes.size.array;
        const alphas = this.particles.geometry.attributes.alpha.array;
        
        this.particles.material.uniforms.time.value = this.time;
        this.handOffsetX += (handPositionX - this.handOffsetX) * 0.1;
        
        if (explosionForce > 0.1 && !this.isExpanded) {
            this.isExpanded = true;
            this.explosionStartTime = this.time;
            const textData = this.generateTextPositions('HOLA');
            this.textParticles = textData.positions;
            this.textParticleVelocities = textData.velocities;
            this.textActive = false;
            this.textDissolving = false;
            console.log(`✨ Expansión iniciada`);
        }
        
        if (explosionForce < 0.1 && this.isExpanded) {
            this.isExpanded = false;
            this.textActive = false;
            this.textDissolving = false;
            this.explosionStartTime = 0;
            console.log(`🔵 Volviendo a esfera`);
        }
        
        const timeInExpansion = this.isExpanded ? (this.time - this.explosionStartTime) : 0;
        const shouldShowText = timeInExpansion > 3.0 && explosionForce > 0.5;
        
        if (shouldShowText && !this.textActive && !this.textDissolving) {
            this.textActive = true;
            console.log(`📝 Texto "HOLA" activado`);
        }
        
        if (this.textActive && explosionForce < 0.5) {
            this.textActive = false;
            this.textDissolving = true;
            this.dissolveStartTime = this.time;
            console.log(`💨 Viento destruyendo texto...`);
        }
        
        const dissolveTime = this.textDissolving ? (this.time - this.dissolveStartTime) : 0;
        const dissolveDuration = 1.0;
        
        if (this.textDissolving && dissolveTime > dissolveDuration) {
            this.textDissolving = false;
            console.log(`✅ Texto completamente dispersado`);
        }
        
        if (explosionForce < 0.1) {
            this.emitTrailParticles();
        }
        this.updateTrailParticles();
        
        if (explosionForce < 0.1) {
            // ESTADO BASE
            this.container.rotation.y += 0.008;
            this.container.rotation.x += 0.002;
            
            for (let i = 0; i < this.particleCount; i++) {
                const i3 = i * 3;
                const basePos = this.basePositions[i];
                const velocity = this.particleVelocities[i];
                const phase = this.particlePhases[i];
                
                const drift = Math.sin(this.time * 0.4 + phase) * 0.02;
                
                positions[i3] = basePos.x + velocity.x * drift;
                positions[i3 + 1] = basePos.y + velocity.y * drift;
                positions[i3 + 2] = basePos.z + velocity.z * drift;
                
                const flicker = Math.sin(this.time * 1.5 + phase) * 0.2 + 0.8;
                const pulse = Math.sin(this.time * 0.3 + phase * 0.5) * 0.15 + 0.85;
                alphas[i] = flicker * pulse * 0.9;
            }
            
        } else {
            // ESTADO EXPLOSIÓN
            this.container.rotation.y *= 0.9;
            this.container.rotation.x *= 0.9;
            
            const easedForce = this.easeOutCubic(explosionForce);
            const explosionRadius = 30 * easedForce;
            const rotationOffset = this.handOffsetX * Math.PI * 0.3;
            
            if (this.textActive && this.textParticles.length > 0) {
                // TEXTO CON BRILLO ALEATORIO
                const textParticleCount = Math.min(this.textParticles.length, this.particleCount);
                
                for (let i = 0; i < this.particleCount; i++) {
                    const i3 = i * 3;
                    
                    if (i < textParticleCount) {
                        const targetPos = this.textParticles[i];
                        const currentPos = new THREE.Vector3(
                            positions[i3],
                            positions[i3 + 1],
                            positions[i3 + 2]
                        );
                        
                        currentPos.lerp(targetPos, 0.08);
                        
                        // NUEVO: Agregar micro-fluctuación a la posición
                        const twinkleSpeed = this.particleTwinkleSpeed[i];
                        const twinklePhase = this.particleTwinklePhase[i];
                        const microShake = Math.sin(this.time * twinkleSpeed * 8 + twinklePhase) * 0.03;
                        
                        positions[i3] = currentPos.x + microShake;
                        positions[i3 + 1] = currentPos.y + microShake * 0.7;
                        positions[i3 + 2] = currentPos.z + microShake * 0.5;
                        
                        // NUEVO: Brillo dinámico individual
                        const twinkle = (Math.sin(this.time * twinkleSpeed + twinklePhase) + 1.0) * 0.5;
                        const brightness = 0.5 + twinkle * 0.5; // Rango 0.5 - 1.0
                        alphas[i] = brightness;
                        
                        // NUEVO: Tamaño pulsante
                        const baseSize = this.particleBaseSizes[i];
                        const sizePulse = 1.0 + Math.sin(this.time * twinkleSpeed * 0.7 + twinklePhase) * 0.4;
                        sizes[i] = baseSize * sizePulse;
                        
                    } else {
                        // Partículas de fondo en expansión con brillo
                        const normal = this.normalVectors[i];
                        const basePos = this.basePositions[i];
                        const phase = this.particlePhases[i];
                        const twinkleSpeed = this.particleTwinkleSpeed[i];
                        const twinklePhase = this.particleTwinklePhase[i];
                        
                        const rotatedNormal = new THREE.Vector3(
                            normal.x * Math.cos(rotationOffset) - normal.z * Math.sin(rotationOffset),
                            normal.y,
                            normal.x * Math.sin(rotationOffset) + normal.z * Math.cos(rotationOffset)
                        );
                        
                        const turbulence = Math.sin(this.time * 2.5 + phase) * 0.4 * easedForce;
                        
                        positions[i3] = basePos.x + rotatedNormal.x * explosionRadius + turbulence;
                        positions[i3 + 1] = basePos.y + rotatedNormal.y * explosionRadius + turbulence;
                        positions[i3 + 2] = basePos.z + rotatedNormal.z * explosionRadius;
                        
                        alphas[i] = 0.25;
                        sizes[i] = this.particleBaseSizes[i];
                    }
                }
                
            } else if (this.textDissolving && this.textParticles.length > 0) {
                // DISOLUCIÓN CON VIENTO
                const textParticleCount = Math.min(this.textParticles.length, this.particleCount);
                const dissolveProgress = Math.min(dissolveTime / dissolveDuration, 1.0);
                
                for (let i = 0; i < this.particleCount; i++) {
                    const i3 = i * 3;
                    
                    if (i < textParticleCount) {
                        const textPos = this.textParticles[i];
                        const windVel = this.textParticleVelocities[i];
                        
                        const windOffset = windVel.clone().multiplyScalar(dissolveProgress * 25);
                        windOffset.y -= dissolveProgress * dissolveProgress * 8;
                        
                        const turbulence = Math.sin(this.time * 5.0 + i * 0.1) * dissolveProgress * 3;
                        
                        positions[i3] = textPos.x + windOffset.x + turbulence;
                        positions[i3 + 1] = textPos.y + windOffset.y;
                        positions[i3 + 2] = textPos.z + windOffset.z + turbulence * 0.5;
                        
                        alphas[i] = 1.0 - dissolveProgress;
                        sizes[i] = this.particleBaseSizes[i];
                    } else {
                        const normal = this.normalVectors[i];
                        const basePos = this.basePositions[i];
                        const phase = this.particlePhases[i];
                        
                        const rotatedNormal = new THREE.Vector3(
                            normal.x * Math.cos(rotationOffset) - normal.z * Math.sin(rotationOffset),
                            normal.y,
                            normal.x * Math.sin(rotationOffset) + normal.z * Math.cos(rotationOffset)
                        );
                        
                        const turbulence = Math.sin(this.time * 2.5 + phase) * 0.4 * easedForce;
                        
                        positions[i3] = basePos.x + rotatedNormal.x * explosionRadius + turbulence;
                        positions[i3 + 1] = basePos.y + rotatedNormal.y * explosionRadius + turbulence;
                        positions[i3 + 2] = basePos.z + rotatedNormal.z * explosionRadius;
                        
                        alphas[i] = 0.3;
                        sizes[i] = this.particleBaseSizes[i];
                    }
                }
                
            } else {
                // EXPANSIÓN NORMAL CON BRILLO ALEATORIO
                for (let i = 0; i < this.particleCount; i++) {
                    const i3 = i * 3;
                    const normal = this.normalVectors[i];
                    const basePos = this.basePositions[i];
                    const phase = this.particlePhases[i];
                    
                    // NUEVO: Propiedades de brillo
                    const twinkleSpeed = this.particleTwinkleSpeed[i];
                    const twinklePhase = this.particleTwinklePhase[i];
                    
                    const rotatedNormal = new THREE.Vector3(
                        normal.x * Math.cos(rotationOffset) - normal.z * Math.sin(rotationOffset),
                        normal.y,
                        normal.x * Math.sin(rotationOffset) + normal.z * Math.cos(rotationOffset)
                    );
                    
                    const turbulence = Math.sin(this.time * 2.5 + phase) * 0.4 * easedForce;
                    
                    positions[i3] = basePos.x + rotatedNormal.x * explosionRadius + turbulence;
                    positions[i3 + 1] = basePos.y + rotatedNormal.y * explosionRadius + turbulence;
                    positions[i3 + 2] = basePos.z + rotatedNormal.z * explosionRadius;
                    
                    // NUEVO: Brillo individual aleatorio
                    const twinkle = (Math.sin(this.time * twinkleSpeed + twinklePhase) + 1.0) * 0.5;
                    const sparkle = Math.sin(this.time * twinkleSpeed * 3.0 + twinklePhase * 2.0);
                    const brightness = 0.4 + twinkle * 0.6 + sparkle * 0.15; // Rango variable
                    alphas[i] = Math.max(0.2, Math.min(1.0, brightness));
                    
                    // NUEVO: Tamaño fluctuante
                    const baseSize = this.particleBaseSizes[i];
                    const sizePulse = 1.0 + Math.sin(this.time * twinkleSpeed * 0.5 + twinklePhase) * 0.3;
                    sizes[i] = baseSize * sizePulse;
                }
            }
        }
        
        this.particles.geometry.attributes.position.needsUpdate = true;
        this.particles.geometry.attributes.size.needsUpdate = true;
        this.particles.geometry.attributes.alpha.needsUpdate = true;
    }

    easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }
}
