/* Traduce al espanol las preguntas de seguridad del registro.
   Originales (turco), por si quieres volver atras:
   1 İlk evcil hayvanının adı neydi?   2 Doğduğun şehir hangisi?
   3 İlkokul öğretmeninin adı neydi?   4 En sevdiğin film hangisi?
   5 Annenin kızlık soyadı nedir?      6 İlk arabanın markası neydi? */
USE SRO_WEB_GAME;
UPDATE dbo.WebSecurityQuestion SET text = CASE id
  WHEN 1 THEN N'¿Cómo se llamaba tu primera mascota?'
  WHEN 2 THEN N'¿En qué ciudad naciste?'
  WHEN 3 THEN N'¿Cómo se llamaba tu maestro de primaria?'
  WHEN 4 THEN N'¿Cuál es tu película favorita?'
  WHEN 5 THEN N'¿Cuál es el apellido de soltera de tu madre?'
  WHEN 6 THEN N'¿De qué marca fue tu primer auto?'
  ELSE text END
WHERE id BETWEEN 1 AND 6;
SELECT id, text FROM dbo.WebSecurityQuestion ORDER BY id;
