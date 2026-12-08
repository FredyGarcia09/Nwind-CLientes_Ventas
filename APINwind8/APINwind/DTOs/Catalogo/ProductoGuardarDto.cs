using System.ComponentModel.DataAnnotations;
using APINwind.Utils;

namespace APINwind.DTOs.Catalogo
{
    public class ProductoGuardarDto
    {
        [Required(ErrorMessage = "El nombre del producto es obligatorio.")]
        [StringLength(40, MinimumLength = 3, ErrorMessage = "El nombre del producto debe tener entre 3 y 40 caracteres.")]
        [SinHtmlXss]
        public string ProductName { get; set; } = string.Empty;

        [Range(1, int.MaxValue, ErrorMessage = "El proveedor seleccionado no es válido.")]
        public int? SupplierId { get; set; }

        [Range(1, int.MaxValue, ErrorMessage = "La categoría seleccionada no es válida.")]
        public int? CategoryId { get; set; }

        [StringLength(20, ErrorMessage = "La cantidad por unidad no puede superar los 20 caracteres.")]
        [SinHtmlXss]
        public string? QuantityPerUnit { get; set; }

        [Range(typeof(decimal), "0", "999999999999999", ErrorMessage = "El precio unitario debe ser mayor o igual a 0.")]
        public decimal? UnitPrice { get; set; }

        [Range(0, int.MaxValue, ErrorMessage = "Las unidades en stock no pueden ser negativas.")]
        public int? UnitsInStock { get; set; }

        [Range(0, int.MaxValue, ErrorMessage = "Las unidades en pedido no pueden ser negativas.")]
        public int? UnitsOnOrder { get; set; }

        [Range(0, int.MaxValue, ErrorMessage = "El nivel de reorden no puede ser negativo.")]
        public int? ReorderLevel { get; set; }

        public bool Discontinued { get; set; }
    }
}
