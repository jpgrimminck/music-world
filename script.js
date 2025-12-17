document.addEventListener('DOMContentLoaded', () => {
    const gallery = document.querySelector('.gallery');
    const btn = document.getElementById('ingresar-btn');
    let colors = [];
    let lastPlayed = 0;
    let audioEnabled = false;

    function enableAudio() {
        if (!audioEnabled) {
            audioEnabled = true;
            playAudioWithVolume('Background/1.mp3', BackgroundVolume);
            lastPlayed = 1;
        }
    }

    // Enable audio on first user interaction
    document.addEventListener('touchstart', enableAudio, { once: true });
    document.addEventListener('click', enableAudio, { once: true });

    function getDominantColor(img) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const size = 100;
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        const data = imageData.data;
        const colorCount = {};
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const key = `${r},${g},${b}`;
            colorCount[key] = (colorCount[key] || 0) + 1;
        }
        let maxCount = 0;
        let dominantKey = '';
        for (const key in colorCount) {
            if (colorCount[key] > maxCount) {
                maxCount = colorCount[key];
                dominantKey = key;
            }
        }
        const [r, g, b] = dominantKey.split(',').map(Number);
        return `rgb(${r}, ${g}, ${b})`;
    }

    function darkenColor(color, factor = 0.7) {
        const match = color.match(/rgb\((\d+), (\d+), (\d+)\)/);
        if (match) {
            const r = Math.floor(parseInt(match[1]) * factor);
            const g = Math.floor(parseInt(match[2]) * factor);
            const b = Math.floor(parseInt(match[3]) * factor);
            return `rgb(${r}, ${g}, ${b})`;
        }
        return color;
    }

    function getTextColor(bgColor) {
        const match = bgColor.match(/rgb\((\d+), (\d+), (\d+)\)/);
        if (match) {
            const r = parseInt(match[1]);
            const g = parseInt(match[2]);
            const b = parseInt(match[3]);
            const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
            const textLuminance = Math.round(255 - luminance);
            return `rgb(${textLuminance}, ${textLuminance}, ${textLuminance})`;
        }
        return 'white';
    }

    function interpolateColor(color1, color2, progress) {
        const match1 = color1.match(/rgb\((\d+), (\d+), (\d+)\)/);
        const match2 = color2.match(/rgb\((\d+), (\d+), (\d+)\)/);
        if (match1 && match2) {
            const r = Math.round(parseInt(match1[1]) + (parseInt(match2[1]) - parseInt(match1[1])) * progress);
            const g = Math.round(parseInt(match1[2]) + (parseInt(match2[2]) - parseInt(match1[2])) * progress);
            const b = Math.round(parseInt(match1[3]) + (parseInt(match2[3]) - parseInt(match1[3])) * progress);
            return `rgb(${r}, ${g}, ${b})`;
        }
        return color1;
    }

    function loadColors() {
        const imgs = document.querySelectorAll('.image-container img');
        imgs.forEach((img, index) => {
            const video = img.nextElementSibling;
            if (img.complete) {
                colors[index] = getDominantColor(img);
                if (index === 0) setInitialButtonColor();
                checkVideo(index + 1, img, video);
            } else {
                img.addEventListener('load', () => {
                    colors[index] = getDominantColor(img);
                    if (index === 0) setInitialButtonColor();
                    checkVideo(index + 1, img, video);
                });
            }
        });
    }

    function checkVideo(num, img, video) {
        const src = `videos/${num}.mp4`;
        video.src = src;
        // Hint the browser to preload and allow inline playback (helps on Safari/iOS)
        video.preload = 'auto';
        video.setAttribute('playsinline', '');
        video.style.opacity = '0';
        // Force load to kick off fetching the media
        try {
            video.load();
        } catch (e) {
            console.log('video.load() failed:', e);
        }

        video.addEventListener('canplay', () => {
            video.style.opacity = '1';
            img.style.display = 'none';
            video.play().catch(e => console.log('Video play failed:', e));
        });

        video.addEventListener('error', (e) => {
            // Log detailed error info to help diagnose playback issues
            console.error('Video error for', src, e, video.error);
        });
    }

    let audioContext;
    let currentBackgroundSource = null;
    const BackgroundVolume = 0.1;
    const VoiceVolume = 1;
    const EffectsVolume = 0.2;
    
    function playKeyboardSound() {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
        gainNode.gain.setValueAtTime(EffectsVolume * 0.2, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.05);
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.05);
    }
    
    function playAudioWithVolume(src, volume) {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        fetch(src)
            .then(response => response.arrayBuffer())
            .then(arrayBuffer => audioContext.decodeAudioData(arrayBuffer))
            .then(audioBuffer => {
                if (currentBackgroundSource) {
                    currentBackgroundSource.stop();
                }
                const source = audioContext.createBufferSource();
                const gainNode = audioContext.createGain();
                source.buffer = audioBuffer;
                gainNode.gain.value = volume;
                source.connect(gainNode);
                gainNode.connect(audioContext.destination);
                source.start();
                currentBackgroundSource = source;
            })
            .catch(e => console.log('Audio play failed:', e));
    }

    function typeText(text, element, clear = true, callback) {
        if (clear) {
            element.innerHTML = text.split('').map(letter => `<span style="opacity:0">${letter}</span>`).join('');
            element.style.display = 'block';
            element.style.opacity = '1';
        }
        const spans = element.querySelectorAll('span');
        let i = 0;
        const interval = setInterval(() => {
            spans[i].style.opacity = '1';
            playKeyboardSound();
            i++;
            if (i >= spans.length) {
                clearInterval(interval);
                if (callback) callback();
            }
        }, 100);
    }

    function setInitialButtonColor() {
        if (colors[0]) {
            btn.style.backgroundColor = colors[0];
            btn.style.borderColor = darkenColor(colors[0]);
            btn.style.color = getTextColor(colors[0]);
        }
    }

    loadColors();

    gallery.addEventListener('scroll', () => {
        const scrollLeft = gallery.scrollLeft;
        const imageWidth = window.innerWidth;
        const currentIndex = scrollLeft / imageWidth;
        const baseImage = Math.floor(currentIndex);
        const progress = currentIndex - baseImage;
        let color;
        if (colors[baseImage] && colors[baseImage + 1] && progress > 0) {
            color = interpolateColor(colors[baseImage], colors[baseImage + 1], progress);
        } else {
            color = colors[baseImage] || 'rgb(0,0,0)';
        }
        btn.style.backgroundColor = color;
        btn.style.borderColor = darkenColor(color);
        btn.style.color = getTextColor(color);

        const snappedImage = Math.round(currentIndex) + 1;
        if (snappedImage !== lastPlayed && audioEnabled) {
            playAudioWithVolume(`Background/${snappedImage}.mp3`, BackgroundVolume);
            lastPlayed = snappedImage;
        }
    });

    btn.addEventListener('click', () => {
        const overlay = document.getElementById('overlay');
        const textDisplay = document.getElementById('text-display');
        const textSecondary = document.getElementById('text-secondary');
        overlay.style.display = 'block';
        btn.style.display = 'none';
        const audioM1 = document.getElementById('m1');
        if (audioM1) {
            audioM1.volume = VoiceVolume;
            audioM1.play().catch(e => console.log('M1 play failed:', e));
        }
        typeText('La música vive en este mundo', textDisplay, true, () => {
            setTimeout(() => {
                const audioM2 = document.getElementById('m2');
                if (audioM2) {
                    audioM2.volume = VoiceVolume;
                    audioM2.play().catch(e => console.log('M2 play failed:', e));
                }
                typeText('Solo debes atreverte a sonar', textSecondary, true, () => {
                    setTimeout(() => {
                        btn.style.clipPath = 'inset(0 100% 0 0)';
                        btn.style.backgroundColor = 'white';
                        btn.style.color = 'black';
                        btn.style.borderColor = 'black';
                        btn.textContent = 'Entrar';
                        btn.style.display = 'block';
                        setTimeout(() => {
                            btn.style.clipPath = 'inset(0 0 0 0)';
                        }, 10);
                    }, 1000);
                });
            }, 1000);
        });
    });
});