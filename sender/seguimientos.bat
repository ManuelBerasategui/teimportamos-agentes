@echo off
cd /d "%~dp0"
rem Ventana visible: si WhatsApp pide QR o tarda, lo ves
set VENTANA=visible
rem Lo que muestra la ventana tambien queda en log_seguimientos.txt
set LOG=log_seguimientos.txt
set PYTHONIOENCODING=utf-8
if exist PAUSA del PAUSA
if exist STOP del STOP
echo ==== %date% %time% arranca seguimientos ==== >> log_seguimientos.txt
python responder.py --solo-seguimientos
pause
