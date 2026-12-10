import { z } from "zod";

export const esquemaIngreso = z.object({
  usuario: z.string().trim().min(1, "ingrese su nombre de usuario"),
  clave: z.string().min(1, "ingrese su clave"),
});

export const esquemaCodigoMfa = z.object({
  codigo: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "el codigo mfa debe tener 6 digitos numericos"),
});

export const esquemaCondicion = z
  .object({
    cliente: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "el codigo sap debe tener exactamente 10 digitos numericos"),
    contrato: z.string().min(1, "seleccione un contrato vigente"),
    supervisor_asignado: z.string().min(1, "seleccione el supervisor aprobador"),
    servicio: z.string().optional().default(""),
    familia_servicio: z.string().optional().default(""),
    modalidad: z.enum(["FREE_100", "CUOTA_CANTIDAD", "DESCUENTO_PCT"]),
    valor_descuento: z.string().optional().default(""),
    cuota_limite: z.string().optional().default(""),
    vigencia_desde: z.string().min(1, "indique fecha de inicio"),
    vigencia_termino: z.string().min(1, "indique fecha de termino"),
  })
  .superRefine((datos, ctx) => {
    if (datos.servicio && datos.familia_servicio) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "elija un servicio especifico o una familia, no ambos",
        path: ["familia_servicio"],
      });
    }
    if (datos.vigencia_termino < datos.vigencia_desde) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "la fecha de termino no puede ser menor a la de inicio",
        path: ["vigencia_termino"],
      });
    }
    if (datos.modalidad === "DESCUENTO_PCT") {
      const numero = Number(datos.valor_descuento);
      if (!datos.valor_descuento || Number.isNaN(numero) || numero < 1 || numero > 90) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "el descuento porcentual debe estar entre 1% y 90%",
          path: ["valor_descuento"],
        });
      }
    }
    if (datos.modalidad === "CUOTA_CANTIDAD") {
      const cuota = Number(datos.cuota_limite);
      if (!datos.cuota_limite || !Number.isInteger(cuota) || cuota <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "la cuota debe ser un numero entero mayor a cero",
          path: ["cuota_limite"],
        });
      }
    }
  });

export const esquemaSimulacion = z.object({
  codigo_sap: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "el codigo sap debe tener exactamente 10 digitos numericos"),
  codigo_servicio: z.string().trim().min(1, "seleccione o ingrese un codigo de servicio"),
  fecha_evento: z.string().optional().default(""),
});
